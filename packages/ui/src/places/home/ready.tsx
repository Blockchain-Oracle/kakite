// What got ready while they did something else. It lies in the tray where it was being made, hops once, and its name says what it is now.
import { madeNow, readyAs } from '@kakite/core/kept/made'
import type { Job } from '@kakite/core/kept/job'
import { useShape } from '../../frame/shape-context.ts'
import { JobIn } from '../../moments/job.tsx'
import { Look } from '../../parts/made.tsx'
import { JobMark } from '../../parts/saved-mark.tsx'
import { Go } from '../../parts/which-window.tsx'
import { useBeside } from '../../use/beside.ts'
import { useThings } from '../../use/things.ts'

/** `front`: what lies on the paper, and `parts` what's in it. `isFree`: nothing lies there, and they aren't writing. Then it comes onto it by itself. */
export function useReady(front: string | undefined, isFree: boolean, parts: readonly string[] = []) {
  const { jobs } = useThings(),
    { say } = useShape()
  const all = useBeside({
    begun: jobs.map(({ id }) => id),
    front,
    isThere: (id) => parts.includes(id),
    isFree,
    isInSight: true,
    show: (id) => say(<JobIn key={id} id={id} done={() => say(null)} />),
  })
  return all.flatMap(({ job, isNews }) => (isNews ? [job] : []))
}

export function Ready({ job }: { job: Job }) {
  const { files } = useThings(),
    [made] = madeNow(job, files)?.of ?? []
  return (
    <Go className="tray-item" data-news="" to={['home', job.id]}>
      <b>{readyAs(job, files)}</b>
      <span className={made ? 'tray-paper made' : 'tray-paper'}>
        {made ? (
          <Look file={made} />
        ) : (
          <>
            <JobMark job={job} />
            <span dir="auto">{job.says ?? job.asked}</span>
          </>
        )}
      </span>
    </Go>
  )
}
