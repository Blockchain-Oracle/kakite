// A clip that's being read is kept on the device until its words are here. If the page or the app goes away in the
// middle, it can be offered back: signing something twice because of us is not all right.
import type { TurnActor, TurnSnapshot } from '../signing/turn'
import { answerOf, unread } from './store'

export type Unread = { id: string; at: number; clip: Blob; mirrored: boolean }

/** Held for as long as the page that filmed it is alive, so another tab never takes it for a lost one. */
const lockOf = (id: string) => `unread-${id}`

const isOnItsWay = (turn: TurnSnapshot) => turn.context.source.kind === 'camera' && (turn.matches('working') || turn.matches('recording') || turn.matches('failed'))

export function holdWhileReading(turn: TurnActor, mayKeep: () => boolean) {
  let held: { id: string; unlock: () => void } | undefined

  const letGo = () => {
    if (!held) return
    const { id, unlock } = held
    held = undefined
    void unread('readwrite')
      .then((store) => answerOf(store.delete(id)))
      .catch(() => {})
      .finally(unlock)
  }
  const look = (now: TurnSnapshot) => {
    const { film, mirrored } = now.context
    if (!film || !isOnItsWay(now)) return letGo()
    if (held?.id === film.id || !mayKeep()) return
    letGo()
    const { promise, resolve } = Promise.withResolvers<void>()
    held = { id: film.id, unlock: resolve }
    void navigator.locks?.request(lockOf(film.id), () => promise)
    const one: Unread = { id: film.id, at: Date.now(), clip: film.clip, mirrored }
    // Storage can be full or switched off. Then there's just nothing to give back.
    void unread('readwrite').then((store) => answerOf(store.put(one))).catch(() => {})
  }
  const following = turn.subscribe(look)
  return () => following.unsubscribe()
}

const lost = async (): Promise<Unread[]> => {
  const all: Unread[] = await answerOf((await unread('readonly')).getAll())
  const { held = [] } = (await navigator.locks?.query()) ?? {}
  const alive = new Set(held.map(({ name }) => name))
  return all.filter(({ id }) => !alive.has(lockOf(id)))
}

/** The newest clip that was never read. */
export const lastUnread = async () => (await lost()).toSorted((one, other) => other.at - one.at)[0]

export async function forgetUnread() {
  const old = await lost()
  const store = await unread('readwrite')
  await Promise.all(old.map(({ id }) => answerOf(store.delete(id))))
}
