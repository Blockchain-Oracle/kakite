// What came by itself and nobody has looked at: "You missed one this morning." And what doesn't come any more, because it failed twice.
import { routineName } from '../deeds/again.ts'
import { dayOf } from '../when.ts'
import { dueAt } from './due.ts'
import { partOf } from './every.ts'
import type { Job } from './job.ts'
import { FAILS_AT, newsOf, routineOf } from './routine.ts'

type Lies = { id: string; kind: string; words: string; body: Record<string, unknown> }
export type Came<T extends Lies> = { one: T; name: string; at: number; job: Job }
export type News<T extends Lies> =
  /** It came a moment ago, so it stands there itself. */
  | ({ is: 'came' } & Came<T>)
  | { is: 'missed'; all: Came<T>[]; /** Came in the same while, and is still to be done. */ reminders: T[] }
  | ({ is: 'failed' } & Came<T>)

/** Longer ago than this, they weren't there when it came. */
export const JUST_NOW_MS = 10 * 60_000

/** One thing at a time, and what came goes before what didn't. `isAside`: a reminder they've seen already, and left. */
export function newsNow<T extends Lies>(
  things: readonly T[],
  jobOf: (id: string) => Job | undefined,
  { now, isAside }: { now: number; isAside: (one: T) => boolean },
): News<T> | undefined {
  const all = things
      .filter(({ kind }) => kind === 'routine')
      .flatMap((one): Came<T>[] => {
        const job = newsOf(one, jobOf)
        return job ? [{ one, job, name: routineName(one.words), at: Date.parse(job.madeAt) }] : []
      })
      .toSorted((a, b) => a.at - b.at),
    failed = all.find(({ one }) => isOut(one)),
    came = all.filter(({ one }) => !isOut(one)),
    [first] = came
  if (!first) return failed && { is: 'failed', ...failed }
  if (came.length === 1 && now - first.at < JUST_NOW_MS) return { is: 'came', ...first }
  const reminders = things.filter((one) => {
    const at = one.kind === 'reminder' ? dueAt(one, now) : undefined
    return at !== undefined && now - at >= JUST_NOW_MS && !isAside(one)
  })
  return { is: 'missed', all: came, reminders }
}
/** It doesn't try any more. */
export const isOut = (one: Lies) => {
  const { paused, failed = 0 } = routineOf(one)
  return Boolean(paused) && failed >= FAILS_AT
}

const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
/** "You missed one this morning.", "You missed three." */
export function saysMissed(many: number, at: number, now = new Date()) {
  if (many !== 1) return `You missed ${NUMBERS[many] ?? many}.`
  const when = new Date(at),
    day = dayOf(when.toISOString(), now),
    its =
      day === 'Yesterday'
        ? 'yesterday'
        : day === 'Today'
          ? `this ${partOf(when.getHours())}`.replace('this night', 'last night')
          : `on ${when.toLocaleDateString(undefined, { weekday: 'long' })}`
  return `You missed one ${its}.`
}
/** What came of it, in two lines: the first thing itself, and then the rest. */
export function gistOf({ name, job }: Pick<Came<Lies>, 'name' | 'job'>): { says: string; small?: string | undefined } {
  const [first, ...rest] = (job.rows ?? []).map(({ what, when }) => [what, when].filter(Boolean).join(', '))
  return first ? { says: first, small: rest.join('. ') || name } : { says: name, small: job.says }
}
/** "Google Calendar wants you to sign in again. I’ve paused it." */
export const whyItStopped = ({ needs }: Pick<Job, 'needs'>) =>
  `${needs ? `${needs.name} wants you to sign in again.` : 'Something broke both times.'} I’ve paused it.`
