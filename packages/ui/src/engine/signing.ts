// What signing needs from our server, and what this device remembers about it.
import { Fault } from '@kakite/core/faults'
import type { HearsAgain } from '@kakite/core/hearing/second'
import type { OnlySound } from '@kakite/core/hearing/sound-file'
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
import {
  FILM_READ_WITHIN_MS,
  FILM_SIGNED_WITHIN_MS,
  LEAST_SECONDS,
  LOOK_AT_READING_EVERY_MS,
  PIECE_BYTES,
  PIECE_TRIES,
} from '@kakite/core/signing/numbers'
import type { SignServer } from '@kakite/core/signing/place'
import { isSlow, sentAt } from '@kakite/core/signing/speed'
import { queryOptions } from '@tanstack/react-query'
import { ask, needsInternet, take } from './ask.ts'
import type { Engine } from './engine.ts'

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

const LEFT = ['signing-left']
/** How many seconds this person can still sign today. */
const leftOf = (person: string | undefined) =>
  queryOptions({ queryKey: [...LEFT, person], queryFn: () => ask<Left>(ADDRESS), staleTime: LEFT_IS_FRESH_MS })
export const isUsedUp = (left: Left | undefined) =>
  left !== undefined && left.left < LEAST_SECONDS && (!left.until || new Date(left.until).getTime() > Date.now())

export function newSigning(engine: Engine) {
  /** A sentence that wasn't English, once more. Only its sound goes out, and nobody keeps it. */
  const hearAgain: HearsAgain = async (sound, gone) =>
    ask(`${ADDRESS}/again`, { method: 'POST', as: await myself(), file: sound, gone })
  async function myself() {
    const person = await engine.me.somebody()
    if (!person) throw new Fault('who-is-this')
    return person.id
  }

  /** Has a film read, and waits for its words. Asked again under the same name, it goes on with the same reading. */
  async function readFilm(clip: Clip, { careful, gone }: { careful: boolean; gone?: AbortSignal }) {
    return (await readClip(clip, { careful, gone })).words
  }

  /** Keep the exact cut alongside its phrase times for the signer to review locally. */
  async function readClip(clip: Clip, { careful, gone }: { careful: boolean; gone?: AbortSignal | undefined }) {
    gone?.throwIfAborted()
    const as = await myself()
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
  async function hearFile(id: string, { seconds, cut }: OnlySound, gone: AbortSignal) {
    needsInternet()
    const as = await myself(),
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

  const lineServer = (): SignServer => ({
    openLine: async (signer) =>
      ask<LinePass>(`${ADDRESS}/lines`, {
        method: 'POST',
        as: await myself(),
        body: { signer } satisfies LineWanted,
      }),
    lineNews: async (id: string, news: LineNews) =>
      ask<Left>(`${ADDRESS}/lines/${id}`, {
        method: 'POST',
        as: await myself(),
        body: news,
        last: news.now === 'over',
      }),
    film: async (signs, signer, gone) =>
      take(`${ADDRESS}/back`, {
        method: 'POST',
        as: await myself(),
        body: { signs, signer } satisfies ToSignBack,
        gone,
        within: FILM_SIGNED_WITHIN_MS,
      }),
  })
  const lookAtLeft = () => engine.asks.invalidateQueries({ queryKey: LEFT })
  async function askLeft() {
    needsInternet()
    return engine.asks.fetchQuery({ ...leftOf(await myself()), staleTime: 0 })
  }

  return { left: leftOf, myself, hearAgain, readFilm, readClip, hearFile, lineServer, lookAtLeft, askLeft }
}
