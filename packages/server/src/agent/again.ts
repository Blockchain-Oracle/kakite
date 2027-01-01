// "Every morning at eight, show me what's on." Each time is a job of its own, and it's begun here: once, and never beside the one before. With nobody there it reads and prepares, and what others will see waits on a card like always.
// How others do it, and where it broke for them: context/research/things-that-come-again.md.
import { nextAfter } from '@kakite/core/kept/every'
import { isOpen, MOST_DOING, newJob } from '@kakite/core/kept/job'
import { cameToNothing, FAILS_AT, routineOf } from '@kakite/core/kept/routine'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { jobs, things } from '../db/schema.ts'
import { stop } from '../kept/changing-a-job.ts'
import { inTurn, type Turn } from '../kept/jobs.ts'
import { keepRoutine, routineIn } from '../kept/routines.ts'
import { onceOf } from './what-comes-along.ts'
import { MOST_AT_ONCE } from './working.ts'

/** Whose hour has come. */
export async function beginAgain() {
  const due = await db()
    .select({ id: things.id, owner: things.owner })
    .from(things)
    .where(
      and(
        eq(things.kind, 'routine'),
        eq(things.gone, false),
        sql`${things.body} ->> 'at' <= ${new Date().toISOString()}`,
        sql`${things.body} ->> 'paused' is null`,
      ),
    )
    .limit(MOST_AT_ONCE)
  // Signed in meanwhile, or gone. The next look finds it.
  for (const { id, owner } of due) await inTurn(owner, (turn) => beginsNow(turn, id)).catch(() => {})
}
/** However many were missed, only one comes of it: yesterday's letters are in today's. */
async function beginsNow(turn: Turn, id: string) {
  const { me, tx, add } = turn,
    row = await routineIn(turn, id),
    now = Date.now()
  if (!row) return
  const { failed = 0, ...its } = routineOf(row)
  // Somebody else was quicker, or they've changed it this very moment.
  if (its.paused || Date.parse(its.at) > now) return
  const at = new Date(nextAfter(its.every, now, its.zone)).toISOString(),
    [before] = await tx
      .select()
      .from(jobs)
      .where(and(eq(jobs.owner, me.id), sql`${jobs.from} ->> 'routine' = ${id}`))
      .orderBy(desc(jobs.n))
      .limit(1),
    isAtIt = before?.stands === 'going',
    isFull =
      (me.guest && me.worked >= FREE_BEFORE_SIGN_IN) ||
      (await tx.$count(jobs, and(eq(jobs.owner, me.id), eq(jobs.stands, 'going')))) >= MOST_DOING
  if (isAtIt || isFull) {
    await keepRoutine(turn, row, { ...its, at, ...(failed && { failed }) })
    return
  }
  const again = before?.id === its.ran && before && cameToNothing(before) ? failed + 1 : 0
  // What still waits from the last time is old, and the new one takes its place.
  if (before && isOpen(before)) await stop(turn, before, me.id)
  const job = newJob()
  await add({
    id: job,
    asked: row.words,
    from: {
      device: before?.from.device ?? '',
      can: before?.from.can ?? [],
      zone: its.zone,
      known: before?.from.used ?? [],
      routine: id,
    },
    heard: onceOf({ words: row.words, its, isFirst: false }),
  })
  await keepRoutine(turn, row, { ...its, at, ran: job, ...(again && { failed: again }) })
}

/** It came to an end, or to a question. The same trouble twice in a row isn't tried a third time. */
export async function afterIt(owner: string, job: string, routine: string) {
  await inTurn(owner, async (turn) => {
    const row = await routineIn(turn, routine),
      its = row && routineOf(row)
    if (!row || !its || its.paused || its.ran !== job || (its.failed ?? 0) + 1 < FAILS_AT) return
    const [how] = await turn.tx.select({ stands: jobs.stands, shows: jobs.shows }).from(jobs).where(eq(jobs.id, job))
    if (how && cameToNothing(how)) await keepRoutine(turn, row, { ...its, failed: FAILS_AT, paused: true })
  }).catch(() => {})
}
