// What goes on while they do something else. A second, smaller black shape: each job with its own name and its own Stop.
import { isOpen, type Job } from '@kakite/core/jobs'
import { ChevronRight, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useToJobs } from '../data/jobs.ts'
import { useThings } from '../data/things.ts'
import { jobLine, waitsForYes } from './job.tsx'
import { Go } from './where.tsx'

const MOST = 3

/** `inFront`: the one that the big shape shows. `look` puts another one there. */
export function Beside({ inFront, isListed = false, of, passes, shows, look }: { inFront: string | undefined; /** The page itself shows them. */ isListed?: boolean; /** Only these are shown. */ of?: string[]; /** How it ended goes by itself after this long, where it's in the way of something else. */ passes?: number; shows?: (is: boolean) => void; look: (id: string) => void }) {
  const { jobs: all } = useThings(), jobs = of ? all.filter(({ id }) => of.includes(id)) : all, toJobs = useToJobs()
  /** Those this page saw going. So how one ended, or what it asks, is news until they've looked. */
  const [saw, setSaw] = useState<string[]>([])
  const now = jobs.filter(({ id }) => saw.includes(id) && id !== inFront).concat(jobs.filter(({ id, stands }) => (id === inFront ? stands === 'going' : stands === 'going' && !saw.includes(id)))).map(({ id }) => id)
  if (now.length !== saw.length || now.some((id) => !saw.includes(id))) setSaw(now)
  const its = jobs.filter(({ id }) => id !== inFront && saw.includes(id)), shown = its.slice(0, MOST)
  const over = passes && !isListed ? shown.filter((job) => !isOpen(job) && !waitsForYes(job)).map(({ id }) => id).join() : '', isShown = shown.length > 0 && !isListed
  useEffect(() => { if (!over) return; const timer = setTimeout(() => setSaw((ids) => ids.filter((id) => !over.split(',').includes(id))), passes); return () => clearTimeout(timer) }, [over, passes])
  useEffect(() => shows?.(isShown), [shows, isShown])
  if (!isShown) return null
  const put = (job: Job) => { if (isOpen(job)) void toJobs({ do: 'stop', id: job.id }).catch(() => {}); else setSaw(saw.filter((id) => id !== job.id)) }
  return (
    <ul className="beside" aria-label="Also going on">
      {shown.map((job) => (
        <li key={job.id} data-stands={job.stands}>
          <button type="button" onClick={() => look(job.id)}>{job.stands === 'going' && <span className="spinner" aria-hidden />}<span><b>{job.asked}</b><small>{jobLine(job)}</small></span></button>
          <button type="button" className="shuts" aria-label={`${isOpen(job) ? 'Stop' : 'Put away'} “${job.asked}”`} onClick={() => put(job)}><X size={17} aria-hidden /></button>
        </li>
      ))}
      {its.length > MOST && <li><Go to={['home']}>{its.length - MOST} more<ChevronRight size={16} aria-hidden /></Go></li>}
    </ul>
  )
}
