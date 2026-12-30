import { becameOf, didOf, failedIn, newestOf, sourcesIn, type From, type Job, type Step } from '@kakite/core/jobs'

export const pendingIn = (job: Job) => newestOf(job).findLast(step => step.stands === 'doing')
export const readFailed = (step: Step) => step.looks && step.app && (step.stands === 'no' || step.stands === 'unsure')

// A successful lookup never resolves a failed change. A second read in
// the same app might be for a different item, so keep both attempts visible.
export function outcome(job: Job) {
  const steps = newestOf(job), current = { steps }, changes = didOf(current)
  const waiting = changes.some(step => step.stands === 'doing' || step.stands === 'waits')
  const failed = failedIn(current).length > 0 || changes.some(step => step.stands === 'unsure')
  const undone = changes.length > 0 && changes.every(step => step.stands === 'undone')
  const read = steps.find(readFailed)
  const problem = read && `I couldn’t finish a lookup in ${read.app}`
  const result = failed || waiting || steps.some(step => step.card && !undone) ? becameOf(current)
    : read && (job.looked?.length || job.links?.length) ? job.says
    : undefined
  const words = [problem, result].filter(Boolean).join('. ')
  return { failed: failed || Boolean(read), waiting, undone, words }
}

// Headings identify a single source of this answer, never a word in the
// request, an earlier exchange or a connection that still needs permission.
export function answerApp(job: Job, from: From | undefined) {
  if (job.stands !== 'done' || !from || from.isBefore || from.links.length || newestOf(job).some(readFailed)) return
  const [one, ...others] = sourcesIn(from)
  if (one?.app && !others.length && from.looked.every(item => item.app === one.app && item.logo === one.logo)) return one
}
