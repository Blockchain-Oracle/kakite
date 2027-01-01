// Changes something in one of their apps, or puts it on a card for their yes.
// The order of the checks is what keeps them safe: was it begun already, is there such an action, does it only put something back, may it be done at all, is something left open in it, what do they say. Only then it's done.
import { isDeepStrictEqual } from 'node:util'
import type { Allows } from '@kakite/core/apps/app'
import { asFault } from '@kakite/core/faults'
import type { Step } from '@kakite/core/kept/job'
import { bareName } from '@kakite/core/kept/thing'
import type { Ran } from '../apps/composio.ts'
import { keepFiles } from '../files.ts'
import { detailsOf, forBrain, linkIn, nameOf, plainName } from '../apps/what-came-back.ts'
import { answer, isCall, type Call } from '../kept/jobs.ts'
import { isFilled, may, whosInIt } from '../kinds.ts'
import { learnWhere } from '../memory.ts'
import {
  allowed,
  cameWith,
  filesFor,
  filesOn,
  NOBODY_GAVE_IT,
  planOf,
  real,
  runCurrent,
  shownApp,
  signedOut,
  type Plan,
} from './app-action.ts'
import { around } from './around.ts'
import { appIn, withoutOurs } from './as-tools.ts'
import { mayI, mayTell } from './ask-them.ts'
import { saidToInvite } from './an-invite.ts'
import { movedIn } from './moves-in-calendar.ts'
import { answeredIn, argsOf } from './heard.ts'
import { takesBack } from './put-back.ts'
import { answersIn, leftOpen, onCard } from './the-card.ts'
import type { Args } from './tool.ts'
import { untilIn, whenIn } from './when-it-is.ts'
import type { Working } from './working.ts'

/** Actions that worked for them before come along from the start, so nobody looks for the same one every day. */
export const MOST_KNOWN = 10

/** Says if it can go on. It can't while somebody has to answer first. */
export async function changeInApp(job: Working, call: Call): Promise<boolean> {
  const all = argsOf(call),
    said = all.kakite_says,
    args = withoutOurs(all)
  const its = appIn(call.name, job.apps),
    says = String(said || plainName(call.name, its?.app ?? ''))
  const [had] = job.row.steps.filter(({ id }) => id === call.call_id)
  // It was being done when somebody stopped. Nobody knows if it happened, so it's never done again without looking.
  if (had?.stands === 'doing') {
    await job.step(
      call.call_id,
      { says, stands: 'unsure' },
      job.hear(
        answer(call, {
          unknown:
            "The connection broke while this was being done. Look if it happened before you do anything else about it, and don't just do it again.",
        }),
      ),
    )
    return true
  }
  const plan = await planOf(job, call)
  if (!plan) return job.back(call, { did_not_work: 'There is no such action, or that app isn’t connected.' })
  const { at, kind } = plan,
    taken = takesBack(job, plan, args),
    // Whoever invited them hears their answer, whatever its maker says about that action.
    way = taken.length ? 'go' : saidToInvite(job, call.name, args) ? 'card' : may(kind, args, around(job))
  // Two different events can both say “Move meeting”. Compare the actual
  // operation and arguments while still available. Only keep the step IDs.
  const failures = job.row.steps
    .slice(job.row.from.began?.steps ?? 0)
    .filter((step) => step.at === at.id && step.stands === 'no' && !step.looks && !step.dropped)
  const retries =
    kind.is === 'reads' || !failures.length
      ? []
      : job.heard
          .filter(isCall)
          .filter(
            (prior) =>
              prior.name === call.name &&
              failures.some((step) => step.id === prior.call_id) &&
              isDeepStrictEqual(withoutOurs(argsOf(prior)), args),
          )
          .map((prior) => prior.call_id)
  const when = kind.is === 'reads' ? undefined : whenIn(args, job.row.from.zone),
    until = when && untilIn(args, job.row.from.zone),
    moved = when && !taken.length ? movedIn(job, plan, args) : undefined
  const shown = {
    says,
    ...shownApp(at),
    ...(when && { when }),
    ...(until && { until }),
    ...(moved && { moved }),
    ...(retries.length && { retries }),
  }
  if (way === 'theirs') {
    await job.save(
      job.hear(
        answer(call, {
          only_they_may: 'It has NOT happened. Get everything ready for them, and say what to do and where.',
        }),
      ),
    )
    return true
  }
  if (kind.is === 'reads' && way === 'card') return job.back(call, NOBODY_GAVE_IT)
  const allows = taken.length ? 'always' : allowed(job, plan, way)
  if (allows === 'never')
    return job.back(call, {
      not_allowed: `They told you never to do things like this in ${at.name}. It has NOT happened.`,
      note: 'They can change that under Apps.',
    })
  // They see its name, and never our code for it.
  const goAlong = await filesFor(job, plan.action, args)
  if (!goAlong) return job.back(call, { did_not_work: 'That file isn’t there. Find its id with their_notes.' })
  const read = [...goAlong, ...around(job).read]
  const open = way === 'card' && leftOpen(job, plan, args, all.kakite_open)
  if (open) return job.back(call, { did_not_work: open })
  if (way === 'card') {
    const letter = kind.inputs.words.flatMap((name) => (isFilled(args[name]) ? [String(args[name])] : [])).join('\n'),
      theySay = letter
        ? await mayTell(job, call, [letter, ...answersIn(job, letter, all).map(({ words }) => words)].join('\n'))
        : 'yes'
    if (theySay !== 'yes') return theySay === 'no'
    // What Kakite put together for them they've only just seen.
    const isAlways = allows === 'always' && !job.row.from.writes
    await onCard(job, call, args, plan, shown, isAlways, read, all)
    return true
  }
  if (allows === 'ask') {
    const theySay = await mayI(job, call, `Shall I do this in ${at.name}? ${says}`, 'Do it', [
      ...whosInIt(kind.inputs, args, around(job)),
      ...detailsOf(job.filled(args), [], job.row.from.zone, read, job.codes),
    ])
    if (theySay === 'asked') return false
    if (theySay === 'no') return true
  }
  return doInApp(job, call, { plan, args, says, shown, allows, taken, read })
}

/** Nothing stands against it any more. That it's being done is saved before, and what came of it after. */
async function doInApp(
  job: Working,
  call: Call,
  {
    plan,
    args,
    says,
    shown,
    allows,
    taken,
    read,
  }: {
    plan: Plan
    args: Args
    says: string
    shown: Pick<Step, 'says'>
    allows: Allows
    /** The steps it puts back, when they pressed Undo. */ taken: string[]
    read: unknown[]
  },
): Promise<boolean> {
  const { at, kind } = plan
  await job.step(call.call_id, {
    ...shown,
    stands: 'doing',
    ...(kind.is === 'reads' && { looks: true, source: says }),
  })
  const picked = pickedIn(job, kind, args, read)
  const ran = await runCurrent(job, plan, call.name, real(job, args), allows === 'ask' || taken.length > 0).catch(
    (error): Ran => ({ worked: false, why: asFault(error).says, certain: false }),
  )
  // Nothing was begun there, so there's nothing to show either.
  if (!ran.worked && ran.broken) {
    await job.save(
      (now) => ({
        steps: now.steps.filter(({ id }) => id !== call.call_id),
        ...job.hear(answer(call, signedOut(at)))(now),
      }),
      { anyway: true },
    )
    return true
  }
  const link = ran.worked ? linkIn(ran.data) : undefined,
    { data, kept } = ran.worked ? await cameWith(job, call, ran.data, at) : { kept: [] }
  await job.step(
    call.call_id,
    {
      ...shown,
      stands: ran.worked ? 'done' : ran.certain ? 'no' : 'unsure',
      ...(link && { link }),
      ...(ran.worked && !taken.length && kind.is !== 'reads' && { canUndo: true }),
      ...filesOn(kept),
    },
    (now) => ({
      ...(ran.worked && (kind.is === 'reads' || at.isOwn) && { readOthers: true }),
      ...job.hear(
        answer(
          call,
          ran.worked
            ? forBrain(data, job.codes)
            : ran.certain
              ? { did_not_work: ran.why }
              : { unknown: `${ran.why} Look if it happened. Don't just do it again.` },
        ),
      )(now),
      ...(taken.length &&
        ran.worked && {
          steps: now.steps
            .filter(({ id }) => id !== call.call_id)
            .map((one) => (taken.includes(one.id) ? { ...one, stands: 'undone' as const, canUndo: false } : one)),
          undoing: now.undoing.filter((id) => !taken.includes(id)),
        }),
      ...(ran.worked &&
        !taken.length &&
        !at.isOwn && {
          from: { ...now.from, used: [...new Set([call.name, ...(now.from.used ?? [])])] },
        }),
    }),
    {
      anyway: true,
      also: async (turn) => {
        await keepFiles(turn, turn.me.id, kept)
        if (picked && ran.worked && !taken.length)
          await learnWhere(turn.tx, turn.me.id, turn.next, { job: job.row, place: picked, app: at.name })
      },
    },
  )
  return true
}
/** They were asked which list, and this is the one they said. */
function pickedIn(job: Working, { is, inputs: { place } }: Plan['kind'], args: Args, read: unknown[]) {
  const theySaid = new Set(
    answeredIn(job.heard)
      .flatMap((one) => one.split('\n'))
      .map(bareName),
  )
  return is === 'mine'
    ? place
        .flatMap((one) => (isFilled(args[one]) ? [nameOf(String(args[one]), read) ?? String(args[one])] : []))
        .find((name) => theySaid.has(bareName(name)))
    : undefined
}
