// Undo, for something that lies in one of their apps. It's read there once more first: meanwhile somebody may have moved that dinner, and then it's theirs to say whether it still goes. Our own code does all of it, and the brain only hears how it ended.
// When the app doesn't answer, nothing is taken out.
import { isCalendar } from '@kakite/core/day/event'
import { anyway, asksAnyway, isOther, LEAVE_IT, type Version } from '@kakite/core/kept/changed-since'
import { saysYes, type Step } from '@kakite/core/kept/job'
import { saysNo } from '@kakite/core/sentence/pressed-by'
import { againIn, asItIs, type AsItIs, type Asked } from '../apps/as-it-is.ts'
import { runIn } from '../apps/asking-them.ts'
import type { Ran } from '../apps/composio.ts'
import { oneOf, type Connected } from '../apps/connected.ts'
import { movesTo } from '../day/writes.ts'
import { ownIn, realIn } from '../apps/what-came-back.ts'
import { UNDO_CALL } from '../kept/changing-a-job.ts'
import { endsAs, FREE, isCall, notDone, openCalls, THEY_STOPPED } from '../kept/jobs.ts'
import { shownApp } from './app-action.ts'
import { ASKED } from './ask-them.ts'
import { argsOf, readIn } from './heard.ts'
import type { Working } from './working.ts'

type It = {
  step: Step
  at: Connected
  /** The app's own code for it. */ id: string
  /** As it was the last time Kakite had its hands on it. */ was: Version
  isNew: boolean
  again: NonNullable<ReturnType<typeof againIn>>
}
/** It stands beside the step it's about, until that's settled. `done`: they said that it still goes. */
export const askedAbout = (step: string) => `${ASKED}${UNDO_CALL}${step}`

function itIn(job: Working, id: string): It | undefined {
  const step = job.row.steps.find((one) => one.id === id),
    at = job.apps.find((one) => one.id === step?.at),
    call = job.heard.filter(isCall).find((one) => one.call_id === id),
    from = job.heard.findIndex(({ type, call_id: its }) => type === 'function_call_output' && its === id)
  // What they've said never to do there is left to the one way that asks for everything.
  if (!step || !call || from < 0 || !at?.works || at.isOwn || at.may.reads === 'never' || at.may.gone === 'never')
    return undefined
  const changed = new Set(job.row.steps.filter(({ looks }) => !looks).map((one) => one.id)),
    came = job.heard
      .slice(from)
      .filter(({ call_id: its }) => changed.has(String(its)))
      .flatMap((one) => realIn(readIn([one]), job.codes)),
    codes = ownIn(came[0]),
    its = codes.length === 1 ? codes[0]! : '',
    again = its && againIn(call.name, its, realIn(argsOf(call), job.codes)),
    was = came.flatMap((one) => asItIs(one, its, job.row.from.zone) ?? []).findLast(({ version }) => version.name)
  return again && was
    ? { step, at, id: its, was: was.version, isNew: !JSON.stringify(job.heard.slice(0, from)).includes(its), again }
    : undefined
}

/** They may have signed out there, or said no to it, while somebody was being asked. */
export async function runNow(job: Working, at: Connected, { name, args }: Asked): Promise<Ran> {
  const now = await oneOf(job.row.owner, at.id)
  return now?.works && now.n === at.n
    ? runIn(job.row.owner, now, name, args)
    : { worked: false, why: 'The connection changed.', certain: true }
}
/** How it lies there now. Nothing when the app didn't say. */
async function look(job: Working, it: It): Promise<AsItIs | 'gone' | undefined> {
  const ran = await runNow(job, it.at, it.again.reads).catch(() => undefined)
  if (!ran?.worked) return ran?.isNotThere ? 'gone' : undefined
  const is = asItIs(ran.data, it.id, job.row.from.zone)
  return is?.isGone ? 'gone' : is
}

/** That one is settled. With nothing else to put back, and nothing said meanwhile, the job is over again. */
const settle = (job: Working, { step: { id, says } }: It, { isOut, said }: { isOut: boolean; said: string }) =>
  job.save(
    (now) => {
      const undoing = now.undoing.filter((one) => one !== id),
        isAll = !undoing.length && !now.saidSince.length
      return {
        steps: now.steps
          .filter((one) => one.id !== askedAbout(id) && one.id !== `${UNDO_CALL}${id}`)
          .map((one) => (one.id === id && isOut ? { ...one, stands: 'undone' as const, canUndo: false } : one)),
        undoing,
        ...job.hear(...(undoing.length ? [] : notDone(openCalls(now.heard), THEY_STOPPED)), {
          role: 'developer',
          content: `They pressed Undo on "${says}", and that's settled: ${said}`,
        })(now),
        ...(isAll && { stands: endsAs(now), shows: { says: said }, ...FREE }),
      }
    },
    { anyway: isOut },
  )

/** What they said to its question, if it was asked one. Anything that isn't a yes leaves it, and other words go to the brain. */
async function heardBack(job: Working, it: It) {
  const ask = askedAbout(it.step.id),
    said = job.row.saidSince.join('\n')
  if (!said || !job.row.steps.some(({ id, stands }) => id === ask && stands === 'waits')) return
  const isYes = saysYes(said, anyway(it))
  if (isYes || saysNo(said) || saysYes(said, LEAVE_IT)) await job.save(() => ({ saidSince: [] }))
  if (isYes)
    await job.save((now) => ({
      steps: now.steps.map((one) => (one.id === ask ? { ...one, stands: 'done' as const } : one)),
    }))
  else await settle(job, it, { isOut: false, said: 'I left it as it is.' })
}

/** Says if the job can go on, or nothing when what's left isn't for our own hand. */
export async function takeOut(job: Working): Promise<boolean | undefined> {
  const mine = () => job.row.undoing.flatMap((id) => itIn(job, id) ?? [])
  if (!mine().length) return undefined
  for (const it of mine()) await heardBack(job, it)
  const all = mine()
  for (const { step, at } of all)
    await job.step(`${UNDO_CALL}${step.id}`, { says: 'Putting it back', stands: 'doing', ...shownApp(at) })
  const seen = await Promise.all(all.map(async (it) => ({ it, is: await look(job, it) })))
  for (const { it, is } of seen) {
    const { name } = it.at
    if (!is) await settle(job, it, { isOut: false, said: `${name} didn’t answer, so I left it as it is.` })
    else if (is === 'gone') await settle(job, it, { isOut: true, said: `It was gone from ${name} already.` })
    else if (!isOther(it.was, is.version) || isAgreed(job, it)) await out(job, it, is.version)
  }
  const [other] = seen.filter(({ it }) => job.row.undoing.includes(it.step.id) && !isAgreed(job, it))
  if (other && other.is && other.is !== 'gone' && isOther(other.it.was, other.is.version)) {
    await ask(job, other.it, other.is)
    return false
  }
  return job.row.undoing.length ? undefined : job.row.stands === 'going'
}
const isAgreed = (job: Working, { step }: It) =>
  job.row.steps.some(({ id, stands }) => id === askedAbout(step.id) && stands === 'done')

/** Only what Kakite put in or moved, and only when nobody else is in it: they'd get an email about it. The rest goes the way everything goes that others hear of. */
async function out(job: Working, it: It, { who }: Version) {
  const { name } = it.at,
    call = it.isNew ? it.again.takes : movesBack(job, it)
  if (!call || who?.length) return
  const ran = await runNow(job, it.at, call).catch((): Ran => ({ worked: false, why: '', certain: false }))
  if (ran.worked || ran.isNotThere)
    return settle(job, it, { isOut: true, said: it.isNew ? `It’s out of ${name}.` : 'It’s back where it was.' })
  await settle(job, it, {
    isOut: false,
    said: ran.certain
      ? `${name} didn’t ${it.isNew ? 'take it out' : 'move it back'}.`
      : `${name} didn’t answer. Please look ${it.isNew ? 'if it’s still in there' : 'when it is now'}.`,
  })
}
/** To the time it had before. */
function movesBack(job: Working, { step: { id: its, moved }, at: { app }, id }: It): Asked | undefined {
  if (!moved?.from.until || !isCalendar(app)) return undefined
  const args = argsOf(job.heard.filter(isCall).find(({ call_id: one }) => one === its)!),
    { at, until } = moved.from
  return movesTo(app, {
    id,
    inside: String(args.calendar_id || 'primary'),
    start: new Date(at),
    end: new Date(until),
    zone: job.row.from.zone,
    tells: false,
  })
}

const ask = (job: Working, it: It, { version, changedAt }: AsItIs) => {
  const { app, logo } = shownApp(it.at),
    since = { app, ...(logo && { logo }), was: it.was, is: version, isNew: it.isNew, ...(changedAt && { changedAt }) },
    says = asksAnyway(it),
    id = askedAbout(it.step.id)
  return job.save((now) => ({
    stands: 'asking',
    shows: { question: { says, choices: [LEAVE_IT, anyway(it)], may: true, since } },
    steps: [
      ...now.steps.filter((one) => one.id !== id && !one.id.startsWith(UNDO_CALL)),
      { id, says, stands: 'waits', looks: true },
    ],
    ...FREE,
  }))
}
