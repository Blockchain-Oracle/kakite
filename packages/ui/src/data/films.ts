// What somebody signed and couldn't be read yet. The film stays on their own device, and nowhere else, until it's words.
import { asFault, Fault, type FaultCode } from '@kakite/core/faults'
import type { Clip } from '@kakite/core/signing/film'
import { useQuery, type QueryClient } from '@tanstack/react-query'
import { change, forget, read, tellTabs } from './device.ts'
import { personNow, useMe, whenLeft, whileHere } from './me.ts'
import { askLeft, readFilm } from './signing.ts'
import { givenOn, isFor, whoNow, type Held } from './waiting.ts'

/** `words` is there once it's read. `why` is what stopped it the last time, and `stuck` means it never can be read. */
export type KeptFilm = { id: string; at: string; owner?: string; words?: string; why?: FaultCode; stuck?: boolean }

/** Asking again wouldn't change these. */
const NEVER: FaultCode[] = ['film-gone', 'film-unreadable', 'not-understood', 'not-yours']
const LIST = 'films'
const FILMS = ['films']
const nameOf = (id: string) => `film:${id}`
export const filmsHere = async () => (await read<KeptFilm[]>(LIST)) ?? []

async function edit(client: QueryClient, to: (all: KeptFilm[]) => KeptFilm[]) {
  await change<KeptFilm[]>(LIST, (all) => to(all ?? []))
  tellTabs('films')
  await lookAtFilms(client)
}
type To = { [K in keyof KeptFilm]?: KeptFilm[K] | undefined }
const changeOne = (client: QueryClient, id: string, to: To) =>
  edit(client, (all) => all.map((one) => (one.id === id ? ({ ...one, ...to } as KeptFilm) : one)))

export const lookAtFilms = (client: QueryClient) => client.invalidateQueries({ queryKey: FILMS })
export function useFilms() {
  const person = useMe().data?.person?.id
  return (
    useQuery({ queryKey: FILMS, queryFn: filmsHere, networkMode: 'always', staleTime: Infinity }).data ?? []
  ).filter(isFor(person))
}

/** Words and films, in the order they were signed. With no film among them there's nothing left to read. */
export async function keepSigned(client: QueryClient, parts: (string | Clip)[], by?: string) {
  const stillHere = whileHere(),
    owner = whoNow(by),
    one: KeptFilm = { id: crypto.randomUUID(), at: new Date().toISOString(), ...(owner && { owner }) }
  if (parts.every((part) => typeof part === 'string')) one.words = parts.join(' ')
  else await change(nameOf(one.id), () => parts)
  await edit(client, (all) => (stillHere() ? [...all, one] : all))
  if (!stillHere()) {
    await dropFilm(client, one.id)
    throw new Fault('somebody-else')
  }
  return one.id
}

export async function dropFilm(client: QueryClient, id: string) {
  await forget(nameOf(id))
  await edit(client, (all) => all.filter((one) => one.id !== id))
}

/** `asked` when somebody pressed for it: they see it start again. By itself it's tried quietly, or what went wrong would come and go on the screen. */
async function readOne(client: QueryClient, id: string, asked: boolean, gone: AbortSignal) {
  const current = async () =>
    (await filmsHere()).find((one) => one.id === id && !gone.aborted && isFor(personNow(client)?.id)(one))
  const known = await current()
  if (!known || known.words !== undefined) return
  if (known.why && asked) await changeOne(client, id, { why: undefined })
  try {
    const parts = await read<(string | Clip)[]>(nameOf(id))
    if (!parts) throw new Fault('film-gone')
    for (const [i, part] of parts.entries()) {
      if (typeof part === 'string') continue
      // Asked first: sending a whole film just to hear "no more today" would waste their internet.
      if ((await askLeft(client)).left < part.seconds) throw new Fault('your-day-used')
      if (!(await current())) return
      parts[i] = await readFilm(client, part, { careful: false, gone })
      if (!(await current())) return
      // A concurrent discard can win between reading the list and this write.
      await change<(string | Clip)[] | undefined>(nameOf(id), (previous) =>
        previous && !gone.aborted ? parts : previous,
      )
    }
    if (!(await current())) return
    await changeOne(client, id, { words: parts.join(' ').trim(), why: undefined })
    await forget(nameOf(id))
  } catch (error) {
    if (!(await current())) return
    const { code } = asFault(error)
    await changeOne(client, id, { why: code, stuck: NEVER.includes(code) })
    throw error
  }
}

/** Two open tabs take turns, so nothing is sent twice. */
const inTurn = <T>(work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request('kakite-films', work) as Promise<T>) : work()
export async function readKept(client: QueryClient, id: string, asked = true) {
  // Listen before waiting for the lock. A request queued by a previous
  // guest must not start with the next person's account or allowance.
  const pending = new AbortController(),
    stop = whenLeft(() => pending.abort())
  try {
    await inTurn(() => readOne(client, id, asked, pending.signal))
  } finally {
    stop()
  }
}

/** Everything of this person's that still waits. */
export async function readAllKept(client: QueryClient, person: string | undefined) {
  for (const one of (await filmsHere()).filter(isFor(person)))
    if (one.words === undefined && !one.stuck) await readKept(client, one.id, false)
}

export const heldFilms = (client: QueryClient): Held => ({
  owners: async () => (await filmsHere()).map(({ owner }) => owner),
  passOn: (from, to) => edit(client, (all) => givenOn(all, from, to)),
  forget: async (whose) => {
    for (const one of (await filmsHere()).filter(whose)) await dropFilm(client, one.id)
  },
})
