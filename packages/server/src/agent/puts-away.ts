// "Put all the adverts away." They saw how many it is and pressed it, so our own code puts exactly those away, and nobody thinks. They go out of the inbox and nothing is deleted. Which ones it was is written down first, so Undo brings back those and no others.
import { saysBack, saysPutAway } from '@kakite/core/inbox/heap'
import { and, asc, eq, sql } from 'drizzle-orm'
import type { Connected } from '../apps/connected.ts'
import type { Call } from '../apps/look-into.ts'
import { db } from '../db/index.ts'
import { putAway } from '../db/schema.ts'
import { AT_A_TIME, bringsBackIn, heapIn, idsIn, putsAwayIn } from '../inbox/heaps.ts'
import { endsAs, FREE } from '../kept/jobs.ts'
import { shownApp } from './app-action.ts'
import { endsHere } from './into-calendar.ts'
import { runNow } from './take-out.ts'
import type { Working } from './working.ts'

/** Our own name for the step in one mailbox, so a job that's picked up again knows how far it was. */
const AWAY = 'puts-away:',
  /** Then it says that there are more. Every five hundred take a second. */ MOST = 10_000
const stepOf = (at: string) => `${AWAY}${at}`

/** So many are out of each mailbox for certain. */
async function countsOf(job: Working) {
  const each = await db()
      .select({ at: putAway.at, many: sql<number>`sum(cardinality(${putAway.ids}))::int` })
      .from(putAway)
      .where(and(eq(putAway.job, job.row.id), eq(putAway.went, true)))
      .groupBy(putAway.at),
    all = each.reduce((sum, { many }) => sum + many, 0)
  return {
    all,
    at: (at: string) => each.find((one) => one.at === at)?.many ?? 0,
    isMore: each.some(({ many }) => many >= MOST),
  }
}
const rowsOf = (job: Working, at: string) =>
  db()
    .select()
    .from(putAway)
    .where(and(eq(putAway.job, job.row.id), eq(putAway.at, at)))
    .orderBy(asc(putAway.n))
const isThat = (job: Working, at: string, n: number) =>
  and(eq(putAway.job, job.row.id), eq(putAway.at, at), eq(putAway.n, n))

class Silent extends Error {}
/** As them, and only while that app is still connected. */
const asks = (job: Working, one: Connected) => async (call: Call) => {
  const ran = await runNow(job, one, call)
  if (!ran.worked) throw new Silent(ran.why)
  return ran.data
}

/** Says if there's more to do. Nothing at all when they didn't ask for it, or have said something since that somebody has to read. */
export async function putsAway(job: Working): Promise<boolean | undefined> {
  const { sweeps } = job.row.from
  if (!sweeps) return undefined
  const isOver = (at: string) =>
      job.row.steps.some(({ id, stands }) => id === stepOf(at) && (stands === 'done' || stands === 'undone')),
    at = sweeps.at.find((one) => !isOver(one))
  if (at) return putsAwayAt(job, at)
  return job.row.saidSince.length ? undefined : endsHere(job)
}

async function putsAwayAt(job: Working, at: string): Promise<boolean> {
  const { from, before } = job.row.from.sweeps!,
    one = job.apps.find(({ id }) => id === at),
    id = stepOf(at)
  if (!one?.works) return job.stuck('You’re signed out there, so they’re still in your inbox.')
  if (one.may.mine === 'never')
    return job.stuck(`You said I may never change anything in ${one.name}. You can change that under Apps.`)
  const shown = shownApp(one),
    run = asks(job, one)
  if (!job.row.steps.some((step) => step.id === id && step.stands === 'doing'))
    await job.step(id, { says: 'Putting them away', stands: 'doing', ...shown })
  try {
    let rows = await rowsOf(job, at)
    if (!rows.length) {
      const { ids } = await idsIn(run, heapIn(from, new Date(before)), MOST),
        all = Array.from({ length: Math.ceil(ids.length / AT_A_TIME) }, (_, n) => ({
          job: job.row.id,
          at,
          n,
          ids: ids.slice(n * AT_A_TIME, (n + 1) * AT_A_TIME),
        }))
      if (all.length) await db().insert(putAway).values(all)
      rows = await rowsOf(job, at)
    }
    for (const { n, ids } of rows.filter(({ went }) => !went)) {
      await run(putsAwayIn(ids))
      await db()
        .update(putAway)
        .set({ went: true })
        .where(isThat(job, at, n))
      await isOut(job, at, { shown, isLast: n === rows.at(-1)!.n })
    }
    if (!rows.length) await isOut(job, at, { shown, isLast: true })
  } catch (error) {
    if (!(error instanceof Silent)) throw error
    const { all: many } = await countsOf(job)
    await job.save((now) => ({
      steps: now.steps.map((step) => (step.id === id ? { ...step, stands: 'no' as const } : step)),
    }))
    return job.stuck(
      many
        ? `${one.name} stopped answering. ${saysPutAway(many).replace(/\.$/, '')}, and the others are still there.`
        : `${one.name} didn’t answer, so nothing was put away.`,
      { again: true },
    )
  }
  return job.row.stands === 'going'
}

/** Written down after every few hundred, and also when they've pressed Stop meanwhile: what went can always be brought back. */
async function isOut(
  job: Working,
  at: string,
  { shown, isLast }: { shown: ReturnType<typeof shownApp>; isLast: boolean },
) {
  const id = stepOf(at),
    counts = await countsOf(job),
    here = counts.at(at)
  await job.save(
    (now) => {
      const isStopped = now.stands === 'stopped',
        // The next mailbox comes after this one, and only the last of them says what came of it.
        isAll = isLast && now.from.sweeps?.at.at(-1) === at,
        says = `${here} put away`
      return {
        steps: now.steps.map((step) =>
          step.id === id
            ? {
                ...step,
                ...shown,
                says: isLast || isStopped ? says : 'Putting them away',
                stands: isLast || isStopped ? ('done' as const) : ('doing' as const),
                canUndo: here > 0,
              }
            : step,
        ),
        ...(isAll && {
          ...job.hear({
            role: 'developer',
            content: `They pressed it, and ${counts.all} of those emails were put away: out of the inbox, and not deleted. Undo brings them back.`,
          })(now),
          shows: { says: saysPutAway(counts.all, counts.isMore) },
          ...(!now.saidSince.length && !now.undoing.length && { stands: endsAs(now), ...FREE }),
        }),
      }
    },
    { anyway: true },
  )
}

/** Undo. Says if the job can go on, or nothing when what's left isn't one of these. */
export async function bringsBack(job: Working): Promise<boolean | undefined> {
  const which = job.row.undoing.filter((id) => id.startsWith(AWAY))
  if (!which.length) return undefined
  let back = 0,
    silent: string | undefined
  for (const id of which) {
    const at = id.slice(AWAY.length),
      one = job.apps.find((its) => its.id === at)
    try {
      if (!one?.works) throw new Silent()
      // Also those nobody is sure about: what never left is simply still there.
      for (const { n, ids } of await rowsOf(job, at)) {
        await asks(job, one)(bringsBackIn(ids))
        await db()
          .delete(putAway)
          .where(isThat(job, at, n))
        back += ids.length
      }
      await job.save(
        (now) => ({
          steps: now.steps.map((step) =>
            step.id === id ? { ...step, stands: 'undone' as const, canUndo: false } : step,
          ),
        }),
        { anyway: true },
      )
    } catch (error) {
      if (!(error instanceof Silent)) throw error
      silent = one?.name ?? 'Your email'
    }
  }
  const says = silent
    ? `${silent} didn’t answer, so ${back ? 'some of them are' : 'they’re'} still put away.`
    : saysBack(back)
  await job.save((now) => {
    const undoing = now.undoing.filter((id) => !which.includes(id))
    return {
      undoing,
      ...job.hear({ role: 'developer', content: `They pressed Undo on that: ${says}` })(now),
      ...(!undoing.length && !now.saidSince.length && { stands: endsAs(now), shows: { says }, ...FREE }),
    }
  })
  return job.row.undoing.length ? undefined : job.row.stands === 'going'
}
