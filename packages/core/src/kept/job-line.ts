// How a job stands, in a few words: the same in a list, beside the shape and in it.
import { comesOn } from '../when.ts'
import type { Job } from './job.ts'
import { outcome, pendingIn } from './outcome.ts'

/** It has set itself a time, and goes on then with everything closed. */
export const goesOnLater = ({ stands, wakesAt }: Job) => stands === 'waits' && Boolean(wakesAt)
/** One of its cards still lies there. */
export const waitsForYes = ({ steps }: Job) => steps.some(({ card, stands }) => card && stands === 'waits')

export function jobLine(job: Job) {
  const { stands, question, needs, says, wakesAt } = job
  if (stands === 'waits' && wakesAt) return `I go on ${comesOn(wakesAt)}`
  if (stands === 'going') {
    const step = pendingIn(job)
    return step?.looks && step.app ? `Looking in ${step.app}` : (step?.says ?? 'Thinking')
  }
  if (stands === 'asking') return question?.says ?? (needs ? `It needs ${needs.name}` : 'It has a question')
  if (stands === 'waits' || waitsForYes(job)) return 'It waits for your yes'
  if (stands === 'done') return outcome(job).words || says || 'Done'
  return says ?? 'Stopped'
}
