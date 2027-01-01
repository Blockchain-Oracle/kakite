// An action in one of their apps: what it is, whether they've allowed it, and doing it. It's our own code that decides, and never the brain.
import type { Allows } from '@kakite/core/apps/app'
import { fileNameOf } from '@kakite/core/kept/file'
import { accountOf } from '@kakite/core/sentence/which'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { filesIn, type Action, type Ran } from '../apps/composio.ts'
import { oneOf, type Connected } from '../apps/connected.ts'
import { isTrusted, runIn, whereIs } from '../apps/asking-them.ts'
import { db } from '../db/index.ts'
import { jobs } from '../db/schema.ts'
import { filesOf, keepFiles, type ToKeep } from '../files.ts'
import { forBrain, plainName, realIn } from '../apps/what-came-back.ts'
import type { Call } from '../kept/jobs.ts'
import { isFilled, may, sorted, type Sorted } from '../kinds.ts'
import { takeOut } from '../taken-out.ts'
import { around } from './around.ts'
import { withoutOurs } from './as-tools.ts'
import { argsOf } from './heard.ts'
import type { Args } from './tool.ts'
import type { Working } from './working.ts'

/** What something it asked for is, and in which of their apps it would happen. */
export type Plan = {
  action: Action
  at: Connected
  kind: Sorted
  /** They added this app themselves, and haven't said that this only looks. */ isStrange: boolean
}

export const filesOn = (kept: ToKeep[]) => (kept.length ? { files: kept.map(({ id }) => id) } : {})
export const shownApp = ({ id, app, name, label, hasTwin, isOwn: isTheirs }: Connected) => ({
  app: name,
  at: id,
  ...(hasTwin && { account: label }),
  ...(!isTheirs && { logo: app }),
})
export const NOBODY_GAVE_IT = {
  not_done: 'It would open an address that nobody gave you. Use one that they or their apps gave you, or do without.',
}
export const signedOut = ({ app, name }: Connected) => ({
  signed_out: `They were signed out of ${name}, so it has NOT happened. Use connect_app with "${app}", and then do it again.`,
})

const LOOKED_THROUGH = 30
/** Which of these accounts something was done in the last time. */
export async function lastOf(owner: string, among: Connected[]): Promise<string | undefined> {
  const before = await db()
    .select({ steps: jobs.steps })
    .from(jobs)
    .where(eq(jobs.owner, owner))
    .orderBy(desc(jobs.madeAt))
    .limit(LOOKED_THROUGH)
  for (const { steps } of before) {
    const step = steps.findLast(({ at, stands }) => stands === 'done' && among.some(({ id }) => id === at))
    if (step) return step.at
  }
  return undefined
}

/** Nothing at all when there's no such action in their apps. With two accounts there, a rule says which one, and the card shows it. */
export async function planOf(job: Working, call: Call): Promise<Plan | undefined> {
  const found = await whereIs(job.apps, call.name),
    { kakite_account: thinks } = argsOf(call)
  if (!found) return undefined
  const { action, at: all } = found,
    { example, letter } = job.row.from
  const at = example
    ? await oneOf(job.row.owner, example.id)
    : all.length > 1
      ? // Somebody is answered from where they wrote to.
        (all.find(({ id }) => id === letter?.at) ??
        accountOf(all, { said: job.saidAll, thinks, last: await lastOf(job.row.owner, all) }))
      : all[0]
  if (
    example &&
    (!at?.works || at.n !== example.n || at.may.reads === 'never' || !all.some((one) => one.id === example.id))
  )
    return undefined
  if (!at) return undefined
  const kind = await sorted(action, at.isOwn, job.row.owner, job.pay),
    isKnown = at.isOwn && kind.is === 'mine' && isTrusted(at, action)
  return { action, at, kind: isKnown ? { ...kind, is: 'reads' } : kind, isStrange: at.isOwn && !isKnown }
}
/** What they've said about things like this. An event with guests is for others, whatever kind of action makes it. */
export function allowed(job: Working, { at, kind: { is }, isStrange }: Plan, way: 'go' | 'card'): Allows {
  if (job.row.from.example && is !== 'reads') return 'never'
  const says = is === 'money' || is === 'lock' ? 'ask' : at.may[is === 'mine' && way === 'card' ? 'others' : is]
  return isStrange && says === 'always' ? 'ask' : says
}
// Classification can take a while. A different device might have changed
// this connection or the shared defaults before the app is called.
export async function runCurrent(job: Working, plan: Plan, name: string, args: Args, approved: boolean): Promise<Ran> {
  const current = await oneOf(job.row.owner, plan.at.id)
  const changed: Ran = {
    worked: false,
    why: 'The connection or its permissions changed. Ask again under Apps.',
    certain: true,
  }
  if (!current?.works || current.n !== plan.at.n) return changed
  const permission = allowed(job, { ...plan, at: current }, 'go')
  if (permission === 'never' || (permission === 'ask' && !approved)) return changed
  return runIn(job.row.owner, current, name, args)
}

/** What really goes to the app: with the texts they saved, and its own long codes where we use a short name. */
export function real(job: Working, args: Args) {
  return job.filled(realIn(args, job.codes))
}
/** Files that came along in an app's answer are theirs now, and the brain gets our own ids for them. */
export function cameWith(job: Working, call: Call, data: unknown, at: Connected) {
  return job.oneByOne(() =>
    takeOut(data, {
      job: job.row.id,
      step: call.call_id,
      asked: job.asked,
      app: at.name,
      room: () => filesOf(job.row.owner).room(),
    }),
  )
}
/** Those that would go along, by the name they have here. Nothing when one of them isn't there. */
export async function filesFor(
  job: Working,
  action: Action,
  args: Args,
): Promise<{ id: string; name: string }[] | undefined> {
  const ids = [
    ...new Set(
      Object.keys(filesIn(action))
        .flatMap((input) => [args[input]].flat())
        .filter(isFilled)
        .map(String),
    ),
  ]
  if (!ids.every((one) => z.uuid().safeParse(one).success)) return undefined
  const all = ids.length ? await filesOf(job.row.owner).some({ ids, most: ids.length }) : []
  return all.length === ids.length ? all.map((file) => ({ id: file.id, name: fileNameOf(file) })) : undefined
}

/** Looks something up in one of their apps. `isPrivate`: from now on something in here is theirs alone, or was written by others. */
export async function lookInApp(job: Working, call: Call): Promise<{ output: unknown; isPrivate?: boolean }> {
  const all = argsOf(call),
    says = all.kakite_says,
    args = withoutOurs(all)
  const plan = await planOf(job, call)
  if (!plan) return { output: { did_not_work: 'That app isn’t connected any more.' } }
  // A simultaneous permission change can invalidate the earlier check.
  // A read that now needs permission must go back through the question.
  if (plan.kind.is !== 'reads' || allowed(job, plan, 'go') !== 'always')
    return { output: { did_not_work: 'Permission changed. Ask again before reading.' } }
  const { at, kind } = plan,
    name = String(says || plainName(call.name, at.app))
  // Even looking can carry something out, in an address that was made up.
  if (may(kind, args, around(job)) !== 'go') return { output: NOBODY_GAVE_IT }
  await job.step(call.call_id, { says: name, stands: 'doing', looks: true, ...shownApp(at) })
  const ran = await runCurrent(job, plan, call.name, realIn(args, job.codes), false),
    { data, kept } = ran.worked ? await cameWith(job, call, ran.data, at) : { kept: [] }
  await job.step(
    call.call_id,
    { says: name, stands: ran.worked ? 'done' : 'no', source: name, ...filesOn(kept) },
    undefined,
    { also: (turn) => keepFiles(turn, turn.me.id, kept) },
  )
  return {
    output: ran.worked ? forBrain(data, job.codes) : ran.broken ? signedOut(at) : { did_not_work: ran.why },
    isPrivate: true,
  }
}
