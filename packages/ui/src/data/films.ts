// What somebody signed and couldn't be read yet. The film stays on their own device, and nowhere else, until it's words.
import { asFault, Fault, type FaultCode } from '@kakite/core/faults'
import type { Clip } from '@kakite/core/signing/film'
import { useQuery, type QueryClient } from '@tanstack/react-query'
import { change, forget, read, tellTabs } from './device.ts'
import { useMe } from './me.ts'
import { askLeft, readFilm } from './signing.ts'
import { givenOn, whoNow } from './waiting.ts'

/** `words` is there once it's read. `why` is what stopped it the last time, and `stuck` means it never can be read. */
export type KeptFilm = { id: string; at: string; owner?: string; words?: string; why?: FaultCode; stuck?: boolean }

/** Asking again wouldn't change these. */
const NEVER: FaultCode[] = ['film-gone', 'film-unreadable', 'not-understood', 'not-yours']
const LIST = 'films'
const FILMS = ['films']
const nameOf = (id: string) => `film:${id}`
const list = async () => (await read<KeptFilm[]>(LIST)) ?? []
/** What a guest signed belongs to whoever is at this device. */
const isFor = (person: string | undefined) => ({ owner }: KeptFilm) => !owner || owner === person

async function edit(client: QueryClient, to: (all: KeptFilm[]) => KeptFilm[]) {
  await change<KeptFilm[]>(LIST, (all) => to(all ?? []))
  tellTabs('films')
  await lookAtFilms(client)
}
type To = { [K in keyof KeptFilm]?: KeptFilm[K] | undefined }
const changeOne = (client: QueryClient, id: string, to: To) => edit(client, (all) => all.map((one) => (one.id === id ? ({ ...one, ...to } as KeptFilm) : one)))

export const lookAtFilms = (client: QueryClient) => client.invalidateQueries({ queryKey: FILMS })
export function useFilms() {
  const person = useMe().data?.person?.id
  return (useQuery({ queryKey: FILMS, queryFn: list, networkMode: 'always', staleTime: Infinity }).data ?? []).filter(isFor(person))
}

/** Words and films, in the order they were signed. With no film among them there's nothing left to read. */
export async function keepSigned(client: QueryClient, parts: (string | Clip)[], by?: string) {
  const owner = whoNow(by), one: KeptFilm = { id: crypto.randomUUID(), at: new Date().toISOString(), ...(owner && { owner }) }
  if (parts.every((part) => typeof part === 'string')) one.words = parts.join(' ')
  else await change(nameOf(one.id), () => parts)
  await edit(client, (all) => [...all, one])
  return one.id
}

export async function dropFilm(client: QueryClient, id: string) {
  await forget(nameOf(id))
  await edit(client, (all) => all.filter((one) => one.id !== id))
}

/** `asked` when somebody pressed for it: they see it start again. By itself it's tried quietly, or what went wrong would come and go on the screen. */
async function readOne(client: QueryClient, id: string, asked: boolean) {
  const known = (await list()).find((one) => one.id === id)
  if (!known || known.words !== undefined) return
  if (known.why && asked) await changeOne(client, id, { why: undefined })
  try {
    const parts = await read<(string | Clip)[]>(nameOf(id))
    if (!parts) throw new Fault('film-gone')
    for (const [i, part] of parts.entries()) {
      if (typeof part === 'string') continue
      // Asked first: sending a whole film just to hear "no more today" would waste their internet.
      if ((await askLeft(client)).left < part.seconds) throw new Fault('your-day-used')
      parts[i] = await readFilm(client, part, { careful: false })
      await change(nameOf(id), () => parts)
    }
    await changeOne(client, id, { words: parts.join(' ').trim(), why: undefined })
    await forget(nameOf(id))
  } catch (error) {
    const { code } = asFault(error)
    await changeOne(client, id, { why: code, stuck: NEVER.includes(code) })
    throw error
  }
}

/** Two open tabs take turns, so nothing is sent twice. */
const inTurn = <T>(work: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request('kakite-films', work) as Promise<T> : work())
export const readKept = (client: QueryClient, id: string, asked = true) => inTurn(() => readOne(client, id, asked))

/** Everything of this person's that still waits. */
export async function readAllKept(client: QueryClient, person: string | undefined) {
  for (const one of (await list()).filter(isFor(person))) if (one.words === undefined && !one.stuck) await readKept(client, one.id, false)
}

export const passFilmsOn = (client: QueryClient, from: string, to: string) => edit(client, (all) => givenOn(all, from, to))

/** Only this person's. Somebody else's still waits for them. */
export async function forgetFilms(client: QueryClient, person: string | undefined) {
  for (const one of (await list()).filter(isFor(person))) await dropFilm(client, one.id)
}
