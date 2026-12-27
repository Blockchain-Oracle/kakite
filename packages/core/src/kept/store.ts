// What someone signed, on their own device and nowhere else. No account and no copy with us.
import type { Line } from '../memory/contract'

export type KeptTurn = {
  id: string
  at: number
  text: string
  /** The same in the other language it was written in. */
  written?: { to: string; text: string }
  /** What the second reading said, while it disagrees and nobody has picked. */
  other?: string
  /** What was done with it, if it asked for something. */
  did?: string
  /** The app it was put into, on a Mac. */
  into?: { name: string; bundleId?: string }
  mirrored: boolean
  /** The film of it. Only the newest ones keep theirs, so this never fills the device. */
  clip?: Blob
  still?: Blob
  /** The line each hand drew, from 0 at rest to 99 by the face. */
  lines?: number[][]
}

const NAME = 'kept'
const TURNS = 'turns'
const UNREAD = 'unread'
const CALLS = 'calls'
const LINES = 'lines'
const CLIPS_KEPT = 60

export const answerOf = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result))
    request.addEventListener('error', () => reject(request.error))
  })

let opened: Promise<IDBDatabase> | undefined
async function openIt() {
  const request = indexedDB.open(NAME, 4)
  request.addEventListener('upgradeneeded', ({ oldVersion }) => {
    if (oldVersion < 1) request.result.createObjectStore(TURNS, { keyPath: 'id' }).createIndex('at', 'at')
    if (oldVersion < 2) request.result.createObjectStore(UNREAD, { keyPath: 'id' })
    if (oldVersion < 3) request.result.createObjectStore(CALLS, { keyPath: 'id' })
    if (oldVersion < 4) request.result.createObjectStore(LINES, { keyPath: 'id' }).createIndex('from', 'from')
  })
  const database = await answerOf(request)
  // Another tab may need to change it, or the browser may take it away. Either way it's opened afresh next time.
  database.addEventListener('versionchange', () => {
    database.close()
    opened = undefined
  })
  database.addEventListener('close', () => void (opened = undefined))
  return database
}
const open = () =>
  (opened ??= openIt().catch((error: unknown) => {
    opened = undefined
    throw error
  }))

const storeOf = (name: string) => async (mode: IDBTransactionMode) => (await open()).transaction(name, mode).objectStore(name)
const turns = storeOf(TURNS)
/** Clips on their way to being read. */
export const unread = storeOf(UNREAD)
export const calls = storeOf(CALLS)
/** What it remembers. */
export const lines = storeOf(LINES)

const listeners = new Set<() => void>()
const others = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(NAME)
const tellHere = () => {
  for (const listener of listeners) listener()
}
others?.addEventListener('message', tellHere)
export const changed = () => {
  tellHere()
  others?.postMessage('changed')
}

export const onKeptChange = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Newest first. */
export const keptTurns = async () => {
  const all: KeptTurn[] = await answerOf((await turns('readonly')).index('at').getAll())
  return all.toReversed()
}

export const hasTurn = async (id: string) => (await answerOf((await turns('readonly')).getKey(id))) !== undefined
/** A turn that was deleted in the meantime stays deleted. */
export async function updateTurn(turn: KeptTurn) {
  if (await hasTurn(turn.id)) await keepTurn(turn)
}

export async function keepTurn(turn: KeptTurn) {
  const store = await turns('readwrite')
  await answerOf(store.put(turn))
  const newest = await answerOf(store.index('at').getAllKeys())
  const outgrown = newest.at(-CLIPS_KEPT - 1)
  if (outgrown !== undefined) {
    const old: KeptTurn = await answerOf(store.get(outgrown))
    if (old.clip) store.put({ ...old, clip: undefined })
  }
  changed()
}

/** What was remembered from something goes with it. It's handed back, for whoever changes their mind. */
export async function forgetFrom(id: string) {
  const store = await lines('readwrite')
  const gone: Line[] = await answerOf(store.index('from').getAll(id))
  await Promise.all(gone.map((line) => answerOf(store.delete(line.id))))
  return gone
}

export async function removeTurn(id: string) {
  await answerOf((await turns('readwrite')).delete(id))
  const gone = await forgetFrom(id)
  changed()
  return gone
}

export async function removeAllTurns() {
  await answerOf((await turns('readwrite')).clear())
  await answerOf((await unread('readwrite')).clear())
  changed()
}
