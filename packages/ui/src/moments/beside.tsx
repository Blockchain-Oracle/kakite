// What goes on while they do something else. A second, smaller black shape: each job with its own name and its own Stop.
import { isOpen, type Job } from '@kakite/core/kept/job'
import { ChevronRight, X } from 'lucide-react'
import { useState } from 'react'
import { useToJobs } from '../use/jobs.ts'
import { useThings } from '../use/things.ts'
import { Look, madeIn } from '../parts/made.tsx'
import { jobLine } from '@kakite/core/kept/job-line'
import { Go, useWhere } from '../parts/which-window.tsx'
import { useAudience } from '../look/audience.ts'

const MOST = 3

/** The jobs that this page saw going and that aren't looked at right now. `put`: it's stopped, or how it ended goes away. */
function useGoesOn(
  /** The one that the big shape shows, and those that are a part of what stands there. */ inSight: readonly string[],
) {
  const { jobs, files } = useThings(),
    toJobs = useToJobs(),
    {
      inside: [page],
    } = useWhere()
  /** Its own page is open, or that of something it made. So they're looking at it. */
  const isLookedAt = (job: Job) =>
    page !== undefined && (job.id === page || job.steps.some(({ files: made }) => made?.includes(page)))
  /** Those this page saw going. So how one ended, or what it asks, is news until they've looked. */
  const [saw, setSaw] = useState<string[]>([])
  const now = jobs
    .filter((job) => saw.includes(job.id) && !inSight.includes(job.id) && (isOpen(job) || !isLookedAt(job)))
    .concat(jobs.filter(({ id, stands }) => stands === 'going' && (inSight.includes(id) || !saw.includes(id))))
    .map(({ id }) => id)
  if (now.length !== saw.length || now.some((id) => !saw.includes(id))) setSaw(now)
  const its = jobs.filter((job) => !inSight.includes(job.id) && saw.includes(job.id) && !isLookedAt(job))
  const put = (job: Job) => {
    if (isOpen(job)) void toJobs({ do: 'stop', id: job.id }).catch(() => {})
    else setSaw(saw.filter((id) => id !== job.id))
  }
  return { its, put, files }
}

/** On a page. `look` puts one of them into the black shape. */
export function Beside({
  inSight,
  isListed,
  look,
}: {
  inSight: readonly string[]
  /** The page itself shows them. */ isListed: boolean
  look: (id: string) => void
}) {
  const { quiet } = useAudience(),
    { its, put, files } = useGoesOn(inSight),
    shown = its.slice(0, MOST)
  if (!shown.length || isListed || quiet) return null
  return (
    <ul className="beside" aria-label="Also going on">
      {shown.map((job) => (
        <li key={job.id} data-stands={job.stands}>
          <Said job={job} made={isOpen(job) ? [] : madeIn(job, files)} look={() => look(job.id)} />
          <button
            type="button"
            className="shuts"
            aria-label={`${isOpen(job) ? 'Stop' : 'Put away'} “${job.asked}”`}
            onClick={() => put(job)}
          >
            <X size={17} aria-hidden />
          </button>
        </li>
      ))}
      {its.length > MOST && (
        <li>
          <Go to={['home']}>
            {its.length - MOST} more
            <ChevronRight size={16} aria-hidden />
          </Go>
        </li>
      )}
    </ul>
  )
}

const FANNED = 3
/** What it made is there to be seen, and one press opens it. */
function Said({ job, made, look }: { job: Job; made: ReturnType<typeof madeIn>; look: () => void }) {
  const [first] = made,
    says = (
      <span>
        <b>{job.asked}</b>
        <small>{first ? 'Ready' : jobLine(job)}</small>
      </span>
    )
  if (first)
    return (
      <Go className="made" to={['library', first.id]}>
        <span className="fan">
          {made.slice(0, FANNED).map((file) => (
            <Look key={file.id} file={file} />
          ))}
        </span>
        {says}
      </Go>
    )
  return (
    <button type="button" onClick={look}>
      {job.stands === 'going' && <span className="spinner" aria-hidden />}
      {says}
    </button>
  )
}
