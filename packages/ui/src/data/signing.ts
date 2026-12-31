// What signing needs from our server, and what this device remembers about it.
import { Fault } from '@kakite/core/faults'
import type {
  HearingWanted,
  Left,
  LineNews,
  LinePass,
  LineWanted,
  Reading,
  ReadingWanted,
  ToSignBack,
} from '@kakite/core/signing/contract'
import { cutOut, type Clip } from '@kakite/core/signing/film'
import type { OnlySound } from '@kakite/core/hearing/sound-file'
import {
  FILM_READ_WITHIN_MS,
  FILM_SIGNED_WITHIN_MS,
  LEADS_BEFORE_ASKING,
  LEAST_SECONDS,
  LOOK_AT_READING_EVERY_MS,
  PIECE_BYTES,
  PIECE_TRIES,
} from '@kakite/core/signing/numbers'
import type { SignServer } from '@kakite/core/signing/place'
import { isSlow, sentAt } from '@kakite/core/signing/speed'
import type { Side } from '@kakite/core/signing/watching'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ask, needsInternet, take } from './ask.ts'
import type { Engine } from '../engine/engine.ts'
import { useMe } from '../use/me.ts'

const ADDRESS = '/api/signing'
/** A film goes up slowly on weak internet. The server's front door gives up after 60 seconds. */
const PIECE_WITHIN_MS = 55_000
const START_READING_WITHIN_MS = 55_000
const AT_ONCE = 3
const LEFT_IS_FRESH_MS = 60_000

const pause = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })
const passes = (error: unknown) => error instanceof Fault && error.soon

async function several<T>(tries: number, work: () => Promise<T>, gone?: AbortSignal): Promise<T> {
  gone?.throwIfAborted()
  try {
    return await work()
  } catch (error) {
    if (gone?.aborted || tries <= 1 || !passes(error)) throw error
    await pause(LOOK_AT_READING_EVERY_MS)
    return several(tries - 1, work, gone)
  }
}

export async function myself(engine: Engine) {
  const person = await engine.me.somebody()
  if (!person) throw new Fault('who-is-this')
  return person.id
}

/** A film or a sound, in pieces. What comes back: how many. */
async function sendUp(as: string, id: string, film: Blob, gone?: AbortSignal) {
  const pieces = Array.from({ length: Math.ceil(film.size / PIECE_BYTES) }, (_, i) => i)
  const send = async (): Promise<void> => {
    const piece = pieces.shift()
    if (piece === undefined) return
    const file = film.slice(piece * PIECE_BYTES, (piece + 1) * PIECE_BYTES)
    await several(
      PIECE_TRIES,
      async () => {
        const began = performance.now()
        await ask(`${ADDRESS}/films/${id}/${piece}`, {
          method: 'PUT',
          as,
          file,
          within: PIECE_WITHIN_MS,
          ...(gone && { gone }),
        })
        // Only the first goes alone, so only that one says how fast the internet is.
        if (piece === 0) sentAt(file.size, performance.now() - began)
      },
      gone,
    )
  }
  const all = pieces.length
  await send()
  const sendRest = async (): Promise<void> => {
    while (pieces.length) await send()
  }
  // On slow internet, several at once only make all of them late.
  await Promise.all(Array.from({ length: isSlow() ? 1 : AT_ONCE }, sendRest))
  return all
}
/** Until its words are there. */
async function readingOf(
  as: string,
  what: 'readings' | 'hearings',
  wanted: ReadingWanted | HearingWanted,
  until: number,
  gone?: AbortSignal,
) {
  gone?.throwIfAborted()
  const cancel = gone ? { gone } : {}
  await ask(`${ADDRESS}/${what}`, { method: 'POST', as, ...cancel, body: wanted, within: START_READING_WITHIN_MS })
  while (Date.now() < until) {
    await pause(LOOK_AT_READING_EVERY_MS)
    gone?.throwIfAborted()
    const reading = await several(
      PIECE_TRIES,
      () => ask<Reading>(`${ADDRESS}/${what}/${wanted.id}`, { as, ...cancel }),
      gone,
    )
    if (reading.now === 'read') return reading
    if (reading.now === 'unreadable') throw new Fault('film-unreadable')
  }
  throw new Fault('sign-speak-down')
}

/** Has a film read, and waits for its words. Asked again under the same name, it goes on with the same reading. */
export async function readFilm(
  engine: Engine,
  clip: Clip,
  { careful, gone }: { careful: boolean; gone?: AbortSignal },
) {
  return (await readClip(engine, clip, { careful, gone })).words
}

/** Keep the exact cut alongside its phrase times for the signer to review locally. */
export async function readClip(
  engine: Engine,
  clip: Clip,
  { careful, gone }: { careful: boolean; gone?: AbortSignal | undefined },
) {
  gone?.throwIfAborted()
  const as = await myself(engine)
  gone?.throwIfAborted()
  const { id, film, seconds } = await cutOut(clip)
  gone?.throwIfAborted()
  const until = Date.now() + FILM_READ_WITHIN_MS
  const reading = await readingOf(
    as,
    'readings',
    {
      id,
      film: id,
      pieces: await sendUp(as, id, film, gone),
      type: film.type === 'video/webm' ? 'video/webm' : 'video/mp4',
      seconds,
      careful,
    },
    until,
    gone,
  )
  return { ...reading, film, seconds }
}
/** What's said in a voice message or a video, on a device that can't hear it by itself. Nothing: they don't want it any more. `id` is its name: asked for again with the same one, it's paid for once. */
export async function hearFile(engine: Engine, id: string, { seconds, cut }: OnlySound, gone: AbortSignal) {
  needsInternet()
  const as = await myself(engine),
    { sound, type } = await cut(),
    until = Date.now() + FILM_READ_WITHIN_MS
  try {
    if (gone.aborted) return undefined
    const pieces = await sendUp(as, id, sound, gone)
    return gone.aborted
      ? undefined
      : (await readingOf(as, 'hearings', { id, film: id, pieces, type, seconds }, until, gone)).words
  } catch (error) {
    if (gone.aborted) return undefined
    throw error
  } finally {
    // What was sent up is thrown away, and what was begun is ended.
    if (gone.aborted) void ask(`${ADDRESS}/films/${id}`, { method: 'DELETE', as, last: true }).catch(() => {})
  }
}

export const lineServer = (engine: Engine): SignServer => ({
  openLine: async (signer) =>
    ask<LinePass>(`${ADDRESS}/lines`, {
      method: 'POST',
      as: await myself(engine),
      body: { signer } satisfies LineWanted,
    }),
  lineNews: async (id: string, news: LineNews) =>
    ask<Left>(`${ADDRESS}/lines/${id}`, {
      method: 'POST',
      as: await myself(engine),
      body: news,
      last: news.now === 'over',
    }),
  film: async (signs, signer, gone) =>
    take(`${ADDRESS}/back`, {
      method: 'POST',
      as: await myself(engine),
      body: { signs, signer } satisfies ToSignBack,
      gone,
      within: FILM_SIGNED_WITHIN_MS,
    }),
})

const LEFT = ['signing-left']
const leftOf = (person: string | undefined) =>
  queryOptions({ queryKey: [...LEFT, person], queryFn: () => ask<Left>(ADDRESS), staleTime: LEFT_IS_FRESH_MS })
/** Known before somebody signs, so nobody is told after. A guest who isn't there yet has a whole day. */
export function useLeft() {
  const person = useMe().data?.person?.id
  const { data } = useQuery({ ...leftOf(person), enabled: Boolean(person) })
  return data
}
export const isUsedUp = (left: Left | undefined) =>
  left !== undefined && left.left < LEAST_SECONDS && (!left.until || new Date(left.until).getTime() > Date.now())
export const lookAtLeft = (engine: Engine) => engine.asks.invalidateQueries({ queryKey: LEFT })
export async function askLeft(engine: Engine) {
  needsInternet()
  return engine.asks.fetchQuery({ ...leftOf(await myself(engine)), staleTime: 0 })
}

/* ---------- what this device remembers: a phone and a computer have different cameras, and a phone is often in the hand you'd sign with ---------- */

type Camera = {
  /** They read what happens to their video, and said yes. */ yes: boolean
  id?: string
  /** One that was this computer's camera before. */ phone?: { room: string; name: string }
  /** It waits for a wave. Off until they switch it on. */ waves?: boolean
  /** Starts nobody asked for: the day, and how many. */ mistakes?: { day: string; count: number }
  /** The hand they sign with, once they've said so. */ hand?: Side
  /** Turns after each other with the left hand, while they haven't. */ lefts?: number
  /** It asked, and never asks again. */ asked?: true
}
const NAME = 'kakite-camera'
let now: Camera | undefined
const hearing = new Set<() => void>()

function saved(): Camera {
  try {
    return { yes: false, ...JSON.parse(localStorage.getItem(NAME) ?? '{}') }
  } catch {
    return { yes: false }
  }
}
export const cameraNow = () => (now ??= saved())
export function setCamera(change: Partial<Camera>) {
  now = { ...cameraNow(), ...change }
  try {
    localStorage.setItem(NAME, JSON.stringify(now))
  } catch {
    /* a private window: it holds until the page closes */
  }
  hearing.forEach((tell) => tell())
}
export function forgetCamera() {
  now = undefined
  try {
    localStorage.removeItem(NAME)
  } catch {
    /* nothing was kept */
  }
  hearing.forEach((tell) => tell())
}
/** Changed in another tab, or taken away there. */
const changedElsewhere = ({ key }: StorageEvent) => {
  if (key === NAME || key === null) {
    now = undefined
    hearing.forEach((tell) => tell())
  }
}
if (typeof window !== 'undefined') window.addEventListener('storage', changedElsewhere)

/** What was seen of their hands in one turn. */
export const signedWith = (hand: Side | undefined) => {
  const { hand: said, asked, lefts = 0 } = cameraNow()
  if (!said && !asked && hand) setCamera({ lefts: hand === 'left' ? lefts + 1 : 0 })
}
export const asksHand = () => {
  const { hand, asked, lefts = 0 } = cameraNow()
  return !hand && !asked && lefts >= LEADS_BEFORE_ASKING
}

const hear = (tell: () => void) => {
  hearing.add(tell)
  return () => {
    hearing.delete(tell)
  }
}
const NOBODY: Camera = { yes: false }
export const useCamera = () => useSyncExternalStore(hear, cameraNow, () => NOBODY)
