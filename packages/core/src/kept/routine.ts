// Something Kakite does for them every morning: how two devices' changes to it meet, when it stops trying, and what there is to look at.
import { isOpen, type Job } from './job.ts'
import { nextAfter } from './every.ts'
import { nextOf, type Body, type Change } from './thing.ts'

export type Routine = Body<'routine'>
/** As it lies anywhere. */
type Its = { kind: string; words: string; body: Record<string, unknown> }
export const isRoutine = <T extends Pick<Its, 'kind'>>(one: T): one is T & { kind: 'routine' } => one.kind === 'routine'
export const routineOf = ({ body }: Pick<Its, 'body'>) => body as Routine

/** It didn't come so many times in a row: then it's told once, and it stops trying. */
export const FAILS_AT = 2
/** Nothing came of it, and trying the same tomorrow won't help: it broke, or an app wants them to sign in. */
export const cameToNothing = ({ stands, shows }: { stands: Job['stands']; shows: Pick<Job, 'needs'> }) =>
  stands === 'stuck' || (stands === 'asking' && Boolean(shows.needs))

const sameTime = (a: Routine, b: Routine) => JSON.stringify(a.every) === JSON.stringify(b.every)
/** A device changed it and didn't know that it had run meanwhile. What they want counts, and when it ran stays: otherwise it would run twice. */
export const meet = (there: Routine, late: Routine): Routine => {
  const { ran: _, ...theirs } = late
  return { ...theirs, at: sameTime(there, late) ? there.at : late.at, ...(there.ran && { ran: there.ran }) }
}

const isoAfter = ({ every, zone }: Routine, now: number) => new Date(nextAfter(every, now, zone)).toISOString()
/** On again. What was missed meanwhile doesn't come after all. */
export const onAgain = ({ paused: _, failed: __, ...its }: Routine, now = Date.now()): Routine => ({
  ...its,
  at: isoAfter(its, now),
})
export const pausedOrOn = (one: Change, now = Date.now()): Change => {
  const its = routineOf(one)
  return nextOf(one, { body: its.paused ? onAgain(its, now) : { ...its, paused: true } })
}
/** They've looked at the last one, or put it away. On every device. */
export const asSeen = (one: Change): Change => {
  const its = routineOf(one)
  return nextOf(one, { body: { ...its, ...(its.ran && { seen: its.ran }) } })
}
/** What came of it, that they haven't looked at. While it's still at it there's nothing to see. */
export function newsOf(one: Its, jobOf: (id: string) => Job | undefined): Job | undefined {
  const { ran, seen } = routineOf(one),
    job = ran && ran !== seen ? jobOf(ran) : undefined
  return job && !job.gone && (job.stands !== 'going' || !isOpen(job)) ? job : undefined
}
