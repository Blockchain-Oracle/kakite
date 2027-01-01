// A timer, an alarm and a reminder, once they're kept: when it's time, and what can be done with one then. The same for all three, so nobody has to ask which it is.
import type { Now } from '../now/now.ts'
import { hasCall } from '../now/wants.ts'
import { cameLast, nextAfter } from './every.ts'
import { nextOf, type Body, type Change, type Kind } from './thing.ts'

export const DUE_KINDS = ['timer', 'alarm', 'reminder'] as const satisfies Kind[]
export type DueKind = (typeof DUE_KINDS)[number]
/** As it lies in the database too, where a kind is only a word. */
type Its = { kind: string; body: Record<string, unknown> }
export const isDueKind = <T extends Pick<Its, 'kind'>>(one: T): one is T & { kind: DueKind } =>
  DUE_KINDS.includes(one.kind as DueKind)
const asTimer = ({ kind, body }: Its) => (kind === 'timer' ? (body as Body<'timer'>) : undefined)

/** Nothing while a timer is held, and nothing for a reminder that's done. One that comes again is due since the last time it came. */
export function dueAt(one: Its, now = Date.now()): number | undefined {
  const timer = asTimer(one)
  if (timer) return timer.left === undefined ? Date.parse(timer.ends) : undefined
  const its = one.body as Body<'reminder'>
  return its.done ? undefined : cameLast(its, now)
}
export const everyOf = ({ kind, body }: Its) => (kind === 'timer' ? undefined : (body as Body<'alarm'>).every)
/** What's left until then, and never more than it's long: a clock that only counts whole seconds can be a little behind. Held, a timer stands still. */
export function leftOf(one: Its, now = Date.now()) {
  const timer = asTimer(one)
  return timer?.left ?? Math.max(0, Math.min(timer?.long ?? Infinity, (dueAt(one, now) ?? Infinity) - now))
}
export const isDue = (one: Its, now = Date.now()) => leftOf(one, now) === 0

/** When the whole screen gets light, counted from when its card is there (rule 56). */
export const LIGHT = {
  /** Enough to see first what it is. */ away: 520,
  /** They're at it, so the card is enough, if they react to it. */ near: 10_000,
} as const
/** Nobody can hear it, so the room gets light. Never for a reminder, and never where somebody else would see it: in a meeting, in a talk, on a shared screen. */
export function lightsAfter(kind: DueKind, now: Now): number | undefined {
  if (kind === 'reminder' || now.talk || hasCall(now) || now.shared === true) return undefined
  return now.typing || now.there === true || now.hands !== 'away' ? LIGHT.near : LIGHT.away
}
/** They did something else for so long, so a reminder moves aside. What nobody has seen yet stays where it is. */
export const ASIDE_MS = 30_000

const MINUTE_MS = 60_000,
  HOUR_MS = 60 * MINUTE_MS
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
/** "8 minutes", "1 hour and 30 minutes", "45 seconds". */
export function lengthOf(ms: number) {
  const all = Math.round(ms / 1_000) * 1_000
  if (all < MINUTE_MS) return many(all / 1_000, 'second')
  const hours = Math.floor(all / HOUR_MS),
    minutes = Math.floor((all % HOUR_MS) / MINUTE_MS),
    seconds = hours ? 0 : (all % MINUTE_MS) / 1_000
  return [hours && many(hours, 'hour'), minutes && many(minutes, 'minute'), seconds && many(seconds, 'second')]
    .filter(Boolean)
    .join(' and ')
}

/** "5 more minutes", "In 10 minutes". A timer runs again, and the others come again. */
export function againIn(one: Change, ms: number, now = Date.now()): Change {
  const at = new Date(now + ms).toISOString(),
    timer = asTimer(one)
  return nextOf(one, { body: timer ? { ends: at, long: ms } : { ...one.body, at } })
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
/** A reminder that's done was something they did, so it's kept. A timer and an alarm have nothing to say afterwards. One that comes again is over for this time. */
export function asOver(one: Change, now = Date.now()): Change {
  const every = everyOf(one)
  if (every) return nextOf(one, { body: { ...one.body, at: isoAfter(one.body as Body<'alarm'>, now) } })
  return nextOf(one, one.kind === 'reminder' ? { body: { ...one.body, done: true } } : { gone: true })
}
/** It doesn't come any more. */
export const asGone = (one: Change): Change => nextOf(one, { gone: true })
const isoAfter = ({ every, zone }: Body<'alarm'>, now: number) => new Date(nextAfter(every!, now, zone)).toISOString()
