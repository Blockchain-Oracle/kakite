// What somebody signed and couldn't be read yet. The film stays on their own device, and nowhere else, until it's words.
import { asFault, Fault, type FaultCode } from '@kakite/core/faults'
import type { Clip } from '@kakite/core/signing/film'
import { change, forget, read, tellTabs } from '../on-device.ts'
import { givenOn, isFor, whoNow, type Held } from './waiting.ts'
import type { Engine } from '../engine.ts'

/** `words` is there once it's read. `why` is what stopped it the last time, and `stuck` means it never can be read. */
export type KeptFilm = { id: string; at: string; owner?: string; words?: string; why?: FaultCode; stuck?: boolean }

/** Asking again wouldn't change these. */
const NEVER: FaultCode[] = ['film-gone', 'film-unreadable', 'not-understood', 'not-yours']
const LIST = 'films'
const FILMS = ['films']
const nameOf = (id: string) => `film:${id}`
export const filmsHere = async () => (await read<KeptFilm[]>(LIST)) ?? []
type To = { [K in keyof KeptFilm]?: KeptFilm[K] | undefined }

/** Two open tabs take turns, so nothing is sent twice. */
const inTurn = <T>(work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request('kakite-films', work) as Promise<T>) : work()

const question = { queryKey: FILMS, queryFn: filmsHere, networkMode: 'always' as const, staleTime: Infinity }

export function newFilms(engine: Engine) {
  async function edit(to: (all: KeptFilm[]) => KeptFilm[]) {
    await change<KeptFilm[]>(LIST, (all) => to(all ?? []))
    tellTabs('films')
    await lookAtFilms()
  }
  const changeOne = (id: string, to: To) =>
    edit((all) => all.map((one) => (one.id === id ? ({ ...one, ...to } as KeptFilm) : one)))

  const lookAtFilms = () => engine.asks.invalidateQueries({ queryKey: FILMS })

  /** Words and films, in the order they were signed. With no film among them there's nothing left to read. */
  async function keepSigned(parts: (string | Clip)[], by?: string) {
    const stillHere = engine.me.whileHere(),
      owner = whoNow(by),
      one: KeptFilm = { id: crypto.randomUUID(), at: new Date().toISOString(), ...(owner && { owner }) }
    if (parts.every((part) => typeof part === 'string')) one.words = parts.join(' ')
    else await change(nameOf(one.id), () => parts)
    await edit((all) => (stillHere() ? [...all, one] : all))
    if (!stillHere()) {
      await dropFilm(one.id)
      throw new Fault('somebody-else')
    }
    return one.id
  }

  async function dropFilm(id: string) {
    await forget(nameOf(id))
    await edit((all) => all.filter((one) => one.id !== id))
  }

  /** `asked` when somebody pressed for it: they see it start again. By itself it's tried quietly, or what went wrong would come and go on the screen. */
  async function readOne(id: string, asked: boolean, gone: AbortSignal) {
    const current = async () =>
      (await filmsHere()).find((one) => one.id === id && !gone.aborted && isFor(engine.me.person()?.id)(one))
    const known = await current()
    if (!known || known.words !== undefined) return
    if (known.why && asked) await changeOne(id, { why: undefined })
    try {
      const parts = await read<(string | Clip)[]>(nameOf(id))
      if (!parts) throw new Fault('film-gone')
      for (const [i, part] of parts.entries()) {
        if (typeof part === 'string') continue
        // Asked first: sending a whole film just to hear "no more today" would waste their internet.
        if ((await engine.signing.askLeft()).left < part.seconds) throw new Fault('your-day-used')
        if (!(await current())) return
        parts[i] = await engine.signing.readFilm(part, { careful: false, gone })
        if (!(await current())) return
        // A concurrent discard can win between reading the list and this write.
        await change<(string | Clip)[] | undefined>(nameOf(id), (previous) =>
          previous && !gone.aborted ? parts : previous,
        )
      }
      if (!(await current())) return
      await changeOne(id, { words: parts.join(' ').trim(), why: undefined })
      await forget(nameOf(id))
    } catch (error) {
      if (!(await current())) return
      const { code } = asFault(error)
      await changeOne(id, { why: code, stuck: NEVER.includes(code) })
      throw error
    }
  }
  async function readKept(id: string, asked = true) {
    // Listen before waiting for the lock. A request queued by a previous
    // guest must not start with the next person's account or allowance.
    const pending = new AbortController(),
      stop = engine.me.whenLeft(() => pending.abort())
    try {
      await inTurn(() => readOne(id, asked, pending.signal))
    } finally {
      stop()
    }
  }

  /** Everything of this person's that still waits. */
  async function readAllKept(person: string | undefined) {
    for (const one of (await filmsHere()).filter(isFor(person)))
      if (one.words === undefined && !one.stuck) await readKept(one.id, false)
  }

  const heldFilms = (): Held => ({
    owners: async () => (await filmsHere()).map(({ owner }) => owner),
    passOn: (from, to) => edit((all) => givenOn(all, from, to)),
    forget: async (whose) => {
      for (const one of (await filmsHere()).filter(whose)) await dropFilm(one.id)
    },
  })

  return {
    look: lookAtFilms,
    question,
    keep: keepSigned,
    drop: dropFilm,
    read: readKept,
    readAll: readAllKept,
    held: heldFilms,
  }
}
