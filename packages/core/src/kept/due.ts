// A timer, an alarm and a reminder, once they're kept: when it's time, and what can be done with one then. The same for all three, so nobody has to ask which it is.
import { nextOf, type Body, type Change, type Kind } from '../things.ts'

export const DUE_KINDS = ['timer', 'alarm', 'reminder'] as const satisfies Kind[]
export type DueKind = (typeof DUE_KINDS)[number]
/** As it lies in the database too, where a kind is only a word. */
type Its = { kind: string; body: Record<string, unknown> }
export const isDueKind = <T extends Pick<Its, 'kind'>>(one: T): one is T & { kind: DueKind } =>
  DUE_KINDS.includes(one.kind as DueKind)
const asTimer = ({ kind, body }: Its) => (kind === 'timer' ? (body as Body<'timer'>) : undefined)

/** Nothing while a timer is held, and nothing for a reminder that's done. */
export function dueAt(one: Its): number | undefined {
  const timer = asTimer(one)
  if (timer) return timer.left === undefined ? Date.parse(timer.ends) : undefined
  const { at, done } = one.body as Body<'reminder'>
  return done ? undefined : Date.parse(at)
}
/** What's left until then. Held, a timer stands still. */
export const leftOf = (one: Its, now = Date.now()) => asTimer(one)?.left ?? Math.max(0, (dueAt(one) ?? Infinity) - now)
export const isDue = (one: Its, now = Date.now()) => leftOf(one, now) === 0

/** "5 more minutes", "In 10 minutes". A timer runs again, and the others come again. */
export function againIn(one: Change, ms: number, now = Date.now()): Change {
  const at = new Date(now + ms).toISOString(),
    timer = asTimer(one)
  return nextOf(one, { body: timer ? { ends: at, long: timer.long } : { ...one.body, at } })
}
/** Only a length can be held. A clock goes on. */
export function heldOrOn(one: Change, now = Date.now()): Change {
  const timer = asTimer(one)
  if (!timer) return one
  const { left, long } = timer
  return nextOf(one, {
    body:
      left === undefined
        ? { ...timer, left: Math.max(1, Math.round(leftOf(one, now))) }
        : { ends: new Date(now + left).toISOString(), long },
  })
}
/** A reminder that's done was something they did, so it's kept. A timer and an alarm have nothing to say afterwards. */
export const asOver = (one: Change): Change =>
  nextOf(one, one.kind === 'reminder' ? { body: { ...one.body, done: true } } : { gone: true })
