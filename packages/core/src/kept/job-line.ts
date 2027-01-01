// How a job stands, in a few words: the same in a list, beside the shape and in it.
import { comesOn } from '../when.ts'
import { failedIn, isOpen, newestOf, type Job } from './job.ts'
import { makesLine, makingOf } from './how-far.ts'
import type { MadeNow } from './made.ts'
import { outcome, pendingIn } from './outcome.ts'

/** It has set itself a time, and goes on then with everything closed. */
export const goesOnLater = ({ stands, wakesAt }: Job) => stands === 'waits' && Boolean(wakesAt)
/** One of its cards still lies there. */
export const waitsForYes = ({ steps }: Job) => steps.some(({ card, stands }) => card && stands === 'waits')

/** `made`: what it made, when that's all it did. */
export function jobLine(job: Job, made?: MadeNow['is']) {
  const { stands, question, needs, says, wakesAt } = job
  if (made === 'pick') return 'Pick one'
  if (made === 'missing') return 'Something is missing'
  if (stands === 'waits' && wakesAt) return `I go on ${comesOn(wakesAt)}`
  if (stands === 'going') {
    const step = pendingIn(job),
      making = step && makingOf(step)
    if (making) return makesLine(making)
    // What it's called comes when it's there. Before, that would read as if it were.
    return step?.app ? `${step.looks ? 'Looking' : 'Doing it'} in ${step.app}` : (step?.says ?? 'Thinking')
  }
  if (stands === 'asking') return question?.says ?? (needs ? `It needs ${needs.name}` : 'It has a question')
  if (stands === 'waits' || waitsForYes(job)) return 'It waits for your yes'
  if (stands === 'done') return outcome(job).words || says || 'Done'
  return says ?? 'Stopped'
}

/** It didn't go the way they wanted. */
export const wentWrong = (job: Job) =>
  job.stands === 'stuck' ||
  failedIn({ steps: newestOf(job) }).length > 0 ||
  newestOf(job).some(({ stands }) => stands === 'unsure')

const SECOND = 1_000,
  /** They've walked away by then. It lies in Library. */ WAITS_MS = 60 * SECOND,
  /** They've seen that it's at it, and it goes on beside the notch. */ GOES_ON_MS = 8 * SECOND,
  STOPPED_MS = 6 * SECOND,
  /** Something new to look at. */ MADE_MS = 16 * SECOND,
  DONE_MS = 10 * SECOND,
  /** They took it back themselves, so there's nothing more to do. */ UNDONE_MS = 4 * SECOND
/** How long it stays over whatever they're doing. What they have to do something about stays longest. `made`: what it made, when that's all it did. */
export const staysMs = (job: Job, made?: MadeNow['is']) =>
  job.stands === 'asking' || job.stands === 'waits' || waitsForYes(job)
    ? WAITS_MS
    : made
      ? made === 'there'
        ? MADE_MS
        : WAITS_MS
      : isOpen(job)
        ? GOES_ON_MS
        : wentWrong(job)
          ? WAITS_MS
          : job.stands === 'stopped'
            ? STOPPED_MS
            : outcome(job).undone
              ? UNDONE_MS
              : DONE_MS
