import {
  becameOf,
  didOf,
  failedIn,
  fromOf,
  newestOf,
  sourcesIn,
  type From,
  type Job,
  type Step,
} from '@kakite/core/jobs'

export const pendingIn = (job: Job) => newestOf(job).findLast((step) => step.stands === 'doing')
export const readFailed = (step: Step) => step.looks && step.app && (step.stands === 'no' || step.stands === 'unsure')

// A successful lookup never resolves a failed change. A second read in
// the same app might be for a different item, so keep both attempts visible.
export function outcome(job: Job) {
  const steps = newestOf(job),
    current = { steps },
    changes = didOf(current)
  const waiting = changes.some((step) => step.stands === 'doing' || step.stands === 'waits')
  const failed = failedIn(current).length > 0 || changes.some((step) => step.stands === 'unsure')
  const undone = changes.length > 0 && changes.every((step) => step.stands === 'undone')
  const read = steps.find(readFailed)
  const problem = read && `I couldn’t finish a lookup in ${read.app}`
  const result =
    failed || waiting || steps.some((step) => step.card && !undone)
      ? becameOf(current)
      : read && (job.looked?.length || job.links?.length)
        ? job.says
        : undefined
  const words = [problem, result].filter(Boolean).join('. ')
  return { failed: failed || Boolean(read), waiting, undone, words }
}

// Headings identify a single source of this answer, never a word in the
// request, an earlier exchange or a connection that still needs permission.
export function answerApp(job: Job, from: From | undefined) {
  if (job.stands !== 'done' || !from || from.isBefore || from.links.length || newestOf(job).some(readFailed)) return
  const [one, ...others] = sourcesIn(from)
  if (one?.app && !others.length && from.looked.every((item) => item.app === one.app && item.logo === one.logo))
    return one
}

// An operation has a destination, which can differ from the apps consulted
// along the way. Only a current, completed change gets an action title.
export function savedAction(job: Job) {
  if (job.stands !== 'done' || newestOf(job).some(readFailed)) return
  const changes = newestOf(job).filter((step) => !step.looks && !step.dropped)
  const [step] = changes
  if (changes.length === 1 && step?.stands === 'done' && step.app && !step.card && !step.files?.length && !step.warns)
    return step
}

/** Use the evidence carried by this turn. A past answer, a suggested
 * connection, or a name in the text never establishes an app identity. */
export function savedSources(job: Job) {
  const steps = newestOf(job).filter((step) => !step.dropped)
  const changes = steps.filter((step) => !step.looks && step.stands === 'done' && step.app)
  const pending = steps.findLast((step) => step.stands === 'doing')
  const from = job.stands === 'done' && steps.every((step) => step.looks && !readFailed(step)) ? fromOf(job) : undefined
  const current = job.stands === 'going' && pending ? [pending] : changes.length ? changes : from ? sourcesIn(from) : []
  const sources = new Map<string, { app: string; logo?: string; accounts: Set<string> }>()
  for (const { app, logo, account } of current) {
    if (!app) continue
    const key = JSON.stringify([app, logo])
    let source = sources.get(key)
    if (!source) {
      source = { app, ...(logo && { logo }), accounts: new Set() }
      sources.set(key, source)
    }
    if (account) source.accounts.add(account)
  }
  return [...sources.values()]
}
