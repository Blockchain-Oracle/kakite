// Everything that goes on, one under the other: how far it is, and its own Stop.
import { nameOfJob, madeNow } from '@kakite/core/kept/made'
import { jobLine } from '@kakite/core/kept/job-line'
import { asChange } from '@kakite/core/kept/kept'
import { asOver, dueAt, heldOrOn, isDue, leftOf } from '@kakite/core/kept/due'
import { isWorking, type Job } from '@kakite/core/kept/job'
import { hasAnswered, isToTell, isWhole, namesIn } from '@kakite/core/inbox/round'
import { answeredSays, nameOfRound } from '@kakite/core/inbox/round-says'
import { useShape } from '../frame/shape-context.ts'
import { Faces } from '../parts/faces.tsx'
import { JobPicture } from '../parts/job-picture.tsx'
import { Thing } from '../parts/thing.tsx'
import { useKeepsDue, useLyingDue } from '../use/due.ts'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useLyingRounds } from '../use/rounds.ts'
import { useThings } from '../use/things.ts'
import { clockOf, sinceOf } from './due-runs.tsx'
import { DuePicture, nameOf } from './due.tsx'
import { TheyAnswered } from './they-answered.tsx'
import { useJobDoes } from './use-job.ts'

const LISTED_MS = 12_000

export function AlsoOn({
  look,
  also = [],
  done,
  isStill,
}: {
  /** The jobs stand there too, and one of them can come in front. */ look?: (job: string) => void
  /** These aren't at it any more, and wait for them. */ also?: readonly string[]
  done: () => void
  /** It stands on a page, and nothing takes it away. */ isStill?: boolean
}) {
  const { runs, lies, now } = useLyingDue(),
    { due } = useEngine(),
    keep = useKeepsDue(),
    { jobs: theirs } = useThings(),
    jobs = look ? theirs.filter((job) => isWorking(job) || also.includes(job.id)) : [],
    { lying } = useLyingRounds(),
    /** They asked several people, and not everybody has answered. */
    rounds = look ? lying.filter((one) => !isWhole(one) || isToTell(one)) : [],
    { say } = useShape(),
    all = [...lies, ...runs],
    many = all.length + jobs.length + rounds.length,
    isLast = many === 1
  usePasses(many ? (isStill ? undefined : LISTED_MS) : 0, done)
  return (
    <div className="also-on">
      {all.map((one) => {
        const name = nameOf(one),
          isOver = isDue(one, now),
          isHeld = dueAt(one) === undefined
        return (
          <Thing
            key={one.id}
            picture={<DuePicture one={one} />}
            says={name}
            small={isOver ? sinceOf(one) : `${clockOf(leftOf(one, now))}${isHeld ? ', held' : ''}`}
          >
            {!isOver && (
              <button
                type="button"
                aria-label={isHeld ? `Go on with “${name}”` : `Hold “${name}”`}
                onClick={() => keep(heldOrOn(asChange(one)))}
              >
                {isHeld ? 'Go on' : 'Hold'}
              </button>
            )}
            <button
              type="button"
              aria-label={`${isOver ? 'Open' : 'Stop'} “${name}”`}
              onClick={() => {
                if (isOver) due.open(one.id)
                else keep(asOver(asChange(one)))
                if (isOver || isLast) done()
              }}
            >
              {isOver ? 'Open' : 'Stop'}
            </button>
          </Thing>
        )
      })}
      {rounds.map((one) => (
        <Thing
          key={one.id}
          picture={<Faces names={namesIn(one)} has={one.asked.map(hasAnswered)} />}
          says={nameOfRound(one)}
          small={answeredSays(one)}
        >
          <button
            type="button"
            aria-label={`Open “${nameOfRound(one)}”`}
            onClick={() => say(<TheyAnswered key={one.id} round={one} close={() => say(null)} />)}
          >
            Open
          </button>
        </Thing>
      ))}
      {jobs.map((job) => (
        <OneJob key={job.id} job={job} look={look} stopped={isLast ? done : undefined} />
      ))}
    </div>
  )
}

function OneJob({
  job,
  look,
  stopped,
}: {
  job: Job
  look: ((job: string) => void) | undefined
  stopped: (() => void) | undefined
}) {
  const { files } = useThings(),
    does = useJobDoes(job),
    name = nameOfJob(job, files)
  return (
    <Thing picture={<JobPicture job={job} files={files} />} says={name} small={jobLine(job, madeNow(job, files)?.is)}>
      {look && (
        <button type="button" aria-label={`Open “${name}”`} onClick={() => look(job.id)}>
          Open
        </button>
      )}
      {isWorking(job) && (
        <button
          type="button"
          aria-label={`Stop “${name}”`}
          disabled={does.busy}
          onClick={() => void does.stop().then(stopped)}
        >
          Stop
        </button>
      )}
    </Thing>
  )
}
