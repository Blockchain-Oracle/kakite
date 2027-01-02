// What a job read goes away after a day. And one that was stopped in the middle of something is told that nobody knows how it ended.
import type { Step } from '@kakite/core/kept/job'
import { and, eq, inArray, lt, ne, or, sql } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { jobs, putAway } from '../db/schema.ts'
import { answer, FREE, inTurn, KEPT_FOR_MS, onlySeen, openCalls, stoppedSays } from '../kept/jobs.ts'
import { ASKED } from './ask-them.ts'
import { MOST_AT_ONCE } from './working.ts'

const MOST_FORGOTTEN = 200,
  longAgo = sql`now() - ${KEPT_FOR_MS} * interval '1 millisecond'`
/** What it asked them on the way is only a step until then. */
const stays = ({ id }: Step) => !id.startsWith(ASKED)
/**
 * What it read for a job goes away a day after it began to read, also when it still waits for them, and also when they've said something to it since. What was done stays, until they delete it, and can be put back for a day after it was.
 * It keeps what they can see anyway: what they asked, and what it said or asked last. So it can still go on from there.
 */
export async function forgetWhatWasRead() {
  // It can't be put back any more, so nobody has to know which emails it was.
  await db()
    .delete(putAway)
    .where(
      inArray(
        putAway.job,
        db()
          .select({ id: jobs.id })
          .from(jobs)
          .where(or(eq(jobs.forgotten, true), eq(jobs.gone, true))),
      ),
    )
  const isOld = and(
    ne(jobs.stands, 'going'),
    eq(jobs.gone, false),
    eq(jobs.forgotten, false),
    or(
      sql`${jobs.stoodAt} < ${longAgo}`,
      sql`coalesce((${jobs.from} ->> 'heardSince')::timestamptz, ${jobs.madeAt}) < ${longAgo}`,
    ),
  )
  for (;;) {
    const old = await db().select({ id: jobs.id, owner: jobs.owner }).from(jobs).where(isOld).limit(MOST_FORGOTTEN)
    let forgotten = 0
    // By way of their count, like every other change: otherwise their devices would go on showing it.
    for (const { id, owner } of old)
      await inTurn(owner, async ({ tx, write }) => {
        const [row] = await tx
          .select()
          .from(jobs)
          .where(and(eq(jobs.id, id), isOld))
        if (!row) return
        const { question, ...shows } = row.shows,
          change = onlySeen(row),
          from = change.from ?? row.from
        if (Date.now() - row.stoodAt.getTime() < KEPT_FOR_MS) return void (await write(id, change))
        await write(id, {
          ...change,
          forgotten: true,
          undoes: {},
          shows: { ...shows, ...(question && { question: { ...question, more: undefined } }) },
          steps: row.steps.filter(stays).map(({ canUndo: _, warns: __, ...step }) => step),
          from: {
            ...from,
            ...(from.began && {
              began: { ...from.began, steps: row.steps.slice(0, from.began.steps).filter(stays).length },
            }),
          },
        })
      }).then(
        () => {
          forgotten += 1
        },
        () => {},
      ) // Deleted meanwhile, or somebody holds it. The next look finds it.
    if (old.length < MOST_FORGOTTEN || !forgotten) return
  }
}

/** They pressed Stop while something was being done, and whoever did it never said how that ended. */
export async function askAfterStopped() {
  const lost = await db()
    .select({ id: jobs.id, owner: jobs.owner })
    .from(jobs)
    .where(and(eq(jobs.stands, 'stopped'), lt(jobs.heldUntil, new Date())))
    .limit(MOST_AT_ONCE)
  for (const { id, owner } of lost)
    await inTurn(owner, async ({ of, write }) => {
      const now = await of(id),
        steps = now.steps
          .filter(({ looks, stands }) => !(looks && stands === 'doing'))
          .map((step) => (step.stands === 'doing' ? { ...step, stands: 'unsure' as const } : step))
      if (now.stands === 'stopped')
        await write(id, {
          steps,
          shows: { says: stoppedSays(steps) },
          heard: [
            ...now.heard,
            ...openCalls(now.heard).map((call) =>
              answer(call, {
                unknown:
                  'They stopped you while this was being done, and nobody knows how it ended. Look before you do anything else about it.',
              }),
            ),
          ],
          ...FREE,
        })
    }).catch(() => {}) // Signed in meanwhile, or gone. The next look finds it.
}
