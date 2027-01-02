// Undo. What it did is put back exactly, and nothing else.
import { dropFiles } from '../files.ts'
import { ownIn } from '../apps/what-came-back.ts'
import { takeAway } from '../due.ts'
import { endsAs, FREE, IS_BACK, notDone, openCalls, THEY_STOPPED } from '../kept/jobs.ts'
import { UNDO_CALL } from '../kept/changing-a-job.ts'
import { isFilled, isMadeUp } from '../kinds.ts'
import type { Item } from '../openai.ts'
import { allowed, type Plan } from './app-action.ts'
import { around } from './around.ts'
import { readIn } from './heard.ts'
import { want } from './on-device.ts'
import { bringsBack } from './puts-away.ts'
import { askedAbout, takeOut } from './take-out.ts'
import type { Args } from './tool.ts'
import type { Working } from './working.ts'

const PRESSED_UNDO = 'They pressed Undo'
/** Said since it last came to an end. */
export const isToldToPutBack = (heard: Item[], undoing: string[]) =>
  heard
    .slice(heard.findLastIndex(({ type }) => type === 'message') + 1)
    .some(
      ({ role, content }) =>
        role === 'developer' &&
        typeof content === 'string' &&
        content.startsWith(PRESSED_UNDO) &&
        undoing.every((id) => content.includes(id)),
    )

/** What a device did, it puts back itself. What lies in an app we know is read again and taken out. For the rest, the brain is told exactly what to take back, and `takesBack` looks if that's what it does. */
export async function putBack(job: Working): Promise<boolean> {
  const { undoing, undoes, steps } = job.row,
    [here] = undoing.filter((id) => undoes[id])
  if (here) {
    const call = `${UNDO_CALL}${here}`,
      its = undoes[here]!
    if (!steps.some(({ id }) => id === call)) {
      await want(job, { call, does: its.does, with: its.with }, { says: 'Putting it back', looks: true })
      return false
    }
    const isAll = undoing.length === 1,
      says = 'That computer didn’t answer, so I couldn’t put it back.'
    await job.save((now) => ({
      steps: now.steps.filter(({ id }) => id !== call),
      undoing: now.undoing.filter((id) => id !== here),
      shows: isAll ? { says } : {},
      ...job.hear(...(isAll ? notDone(openCalls(now.heard), THEY_STOPPED) : []), {
        role: 'developer',
        content: `They wanted something on their computer put back. ${says}`,
      })(now),
      ...(isAll && { stands: endsAs(now), ...FREE }),
    }))
    return !isAll
  }
  // What we made and keep ourselves goes away by our own hand. What it took the place of is there again. What an app gave along with something it did isn't ours: there the app has to put it back.
  const made = steps.filter(({ id, files, at, due }) => undoing.includes(id) && (due || (files?.length && !at)))
  if (made.length) {
    for (const { due } of made) if (due) await takeAway(job.row.owner, due)
    const ids = made.map(({ id }) => id),
      isAll = undoing.every((id) => ids.includes(id))
    await job.save(
      (now) => ({
        steps: now.steps.map((step) =>
          ids.includes(step.id) ? { ...step, stands: 'undone' as const, canUndo: false } : step,
        ),
        undoing: now.undoing.filter((id) => !ids.includes(id)),
        ...job.hear(...(isAll ? notDone(openCalls(now.heard), THEY_STOPPED) : []), {
          role: 'developer',
          content: `They pressed Undo, and ${made.some(({ due }) => due) ? 'these' : 'these files'} are gone again: ${made.map(({ says }) => `"${says}"`).join(', ')}.`,
        })(now),
        ...(isAll && !now.saidSince.length && { stands: endsAs(now), shows: { says: IS_BACK }, ...FREE }),
      }),
      {
        also: (turn) =>
          dropFiles(
            turn,
            job.row.owner,
            made.flatMap(({ files = [] }) => files),
          ),
      },
    )
    return job.row.stands === 'going'
  }
  if (isToldToPutBack(job.heard, undoing)) return true
  const went = (await bringsBack(job)) ?? (await takeOut(job))
  if (went !== undefined) return went
  const which = job.row.steps.filter(({ id }) => job.row.undoing.includes(id))
  if (!which.length) {
    await job.save((now) => ({ undoing: [], stands: endsAs(now), shows: { says: IS_BACK }, ...FREE }))
    return false
  }
  const beside = new Set(which.flatMap(({ id }) => [askedAbout(id), `${UNDO_CALL}${id}`]))
  await job.save((now) => ({
    steps: now.steps.filter(({ id }) => !beside.has(id)),
    ...job.hear(...notDone(openCalls(job.heard), THEY_STOPPED), {
      role: 'developer',
      content: `${PRESSED_UNDO}. Put back exactly this, to how it was before, and nothing else: ${which.map(({ id, says }) => `"${says}" (what you did with the call ${id})`).join('; ')}. Search for the action that takes it away or changes it back. Then say in one short sentence what's back, or that it couldn't be done.`,
    })(now),
  }))
  return true
}
/**
 * The steps this puts back, when that's all it does. Then nobody has to say yes again: they've pressed Undo.
 * Everything it changes has to be the very thing such a step made or changed, by the app's own name for it. Taking something away for good is only for what wasn't there before.
 */
export function takesBack(job: Working, plan: Plan, args: Args): string[] {
  const {
    at: here,
    kind: { is, inputs },
    isStrange,
  } = plan
  // An app they added, one they said never to, or an address nobody gave: then it's asked like anything else.
  if (
    !job.row.undoing.length ||
    isStrange ||
    allowed(job, plan, 'go') === 'never' ||
    isMadeUp(args, around(job)) ||
    (is !== 'gone' && is !== 'mine') ||
    [...inputs.people, ...inputs.to].some((one) => isFilled(args[one]))
  )
    return []
  const ids = inputs.changes
    .flatMap((one) => [args[one]].flat())
    .filter(isFilled)
    .map(String)
  // Only what was done in this very account.
  const steps = job.row.undoing
    .filter((step) => job.row.steps.some(({ id, at }) => id === step && at === here.id))
    .flatMap((step) => {
      const at = job.heard.findIndex(({ type, call_id: id }) => type === 'function_call_output' && id === step),
        before = JSON.stringify(job.heard.slice(0, Math.max(at, 0)))
      return at < 0 ? [] : [{ step, before, its: ownIn(readIn(job.heard.slice(at, at + 1))[0]) }]
    })
  const found = ids.map((id) =>
    steps.find(({ its, before }) => its.includes(id) && (is === 'mine' || !before.includes(id))),
  )
  // It goes back to where it was, and nowhere else.
  const wasThere = inputs.place
    .map((one) => args[one])
    .filter(isFilled)
    .every((place) => steps.some(({ before }) => before.includes(String(place))))
  return ids.length && found.every((one) => one !== undefined) && (is === 'gone' || wasThere)
    ? [...new Set(found.map((one) => one.step))]
    : []
}
