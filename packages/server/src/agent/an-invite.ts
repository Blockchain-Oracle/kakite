// An invitation in their calendar that was looked at in this job: who asked them, for what, and what a step says to it. For our own code, and for the brain's steps the same.
import { asksFor } from '@kakite/core/day/invite'
import type { InviteSays, Who } from '@kakite/core/inbox/thread'
import { asItIs, type AsItIs } from '../apps/as-it-is.ts'
import { objects } from '../apps/what-came-back.ts'
import { answerOf } from '../day/writes.ts'
import { whoAskedFor, isFilled } from '../kinds.ts'
import { around } from './around.ts'
import { calledHere } from './moves-in-calendar.ts'
import type { Args } from './tool.ts'
import type { Working } from './working.ts'

/** What all of them have in common, when it comes again and again. */
const SERIES = ['recurringEventId', 'seriesMasterId'] as const,
  seriesOf = (one: Record<string, unknown>) =>
    SERIES.map((name) => one[name]).find((its): its is string => typeof its === 'string')
export type Invite = Pick<AsItIs, 'isGone'> & {
  by: Who
  /** What it's called. */ about: string
  /** "Lunch with the whole team, Tuesday at half past twelve." */ asks: string
  /** When it is, as it stands right now. */ at: string
  /** By the code it has in what was heard. */ id: string
  series?: string
}
/** `id`: that one thing, or all of a series. */
export function inviteIn(job: Working, id: string): Invite | undefined {
  const { read, mine } = around(job),
    { zone } = job.row.from,
    one = read
      .flatMap((its) => [...objects(its)])
      .findLast((its) => its.start && (its.id === id || seriesOf(its) === id)),
    its = one && asItIs(one, String(one.id), zone),
    [by] = one ? whoAskedFor(one, mine) : []
  if (!one || !its?.version.at || !by) return undefined
  const { name, at, until = at } = its.version,
    series = seriesOf(one)
  return {
    by: calledHere(job, by),
    about: name,
    asks: asksFor({ title: name, start: at, end: until }, { isAgain: series === id }, { now: Date.now(), zone }),
    at,
    id: String(one.id),
    isGone: its.isGone,
    ...(series && { series }),
  }
}
/** This step says yes, no or maybe to one of them. */
export function saidToInvite(job: Working, name: string, args: Args): (Invite & { says: InviteSays }) | undefined {
  const says = answerOf(name, args),
    its = says && isFilled(args.event_id) ? inviteIn(job, String(args.event_id)) : undefined
  return says && its && { ...its, says }
}
/** What every invitation asks that was read here, in our own words for it. */
export const asksRead = (job: Working): string[] =>
  around(job)
    .read.flatMap((its) => [...objects(its)])
    .flatMap(({ id, start }) => (start && typeof id === 'string' ? (inviteIn(job, id)?.asks ?? []) : []))
