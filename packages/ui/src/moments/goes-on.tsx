// "How far is the card?", and the same order once more. One line about what's still going on. When there's more to see than one line, that stands there itself: the job with its parts, the timers with their time.
import { howFar, makingIn, type Making } from '@kakite/core/kept/how-far'
import { goesOnLater, jobLine } from '@kakite/core/kept/job-line'
import type { Job } from '@kakite/core/kept/job'
import { shortly } from '@kakite/core/kept/thing'
import type { ReactNode } from 'react'
import type { GoesOnWhy } from '../engine/say.ts'
import { JobMark } from '../parts/saved-mark.tsx'
import { usePasses } from '../use/passes.ts'
import { useRounds } from '../use/rounds.ts'
import { useThings } from '../use/things.ts'
import { AlsoOn } from './also-on.tsx'
import { JobIn } from './job.tsx'
import { TheyAnswered } from './they-answered.tsx'

/** It stands beside the notch, or in the tray, and goes on there. */
const SAID_MS = 7_000
/** More than these wouldn't fit beside the words. */
const MOST_SQUARES = 4

type Its = {
  id: string
  why: GoesOnWhy
  /** One of several comes in front. */ look: (job: string) => void
  done: () => void
}
export function GoesOn({ id, why, look, done }: Its) {
  const job = useThings().jobOf(id),
    round = useRounds().find((one) => one.id === id),
    making = job && makingIn(job)
  if (why === 'all') return <AlsoOn look={look} done={done} />
  if (round) return <TheyAnswered round={round} close={done} />
  // It's no job, so it's something with a time.
  if (!job) return <AlsoOn done={done} />
  // It waits for them, or is at something that one line doesn't say.
  if (why === 'first' || (job.stands !== 'going' && !goesOnLater(job))) return <JobIn id={id} done={done} />
  if (why === 'twice')
    return (
      <Line done={done} picture={making ? <Squares {...making} /> : <JobMark job={job} />} small={lineOf(job, making)}>
        That’s going on already.
      </Line>
    )
  return making ? (
    <Line done={done} picture={<Squares {...making} />}>
      {howFar(making)}
    </Line>
  ) : (
    <JobIn id={id} done={done} />
  )
}
const lineOf = (job: Job, making: Making | undefined) => {
  const its = jobLine(job)
  return `${making?.name ?? shortly(job.asked)}, ${its.charAt(0).toLowerCase()}${its.slice(1)}`
}

function Line({
  picture,
  small,
  done,
  children,
}: {
  picture: ReactNode
  small?: string
  done: () => void
  children: ReactNode
}) {
  usePasses(SAID_MS, done)
  return (
    <div className="goes-on" data-says-it={small ? undefined : ''} role="status">
      {picture}
      <p>
        {children}
        {small && <small dir="auto">{small}</small>}
      </p>
    </div>
  )
}

/** One for each, and those that are there are full. Nobody has seen them yet, so there's no picture of them. */
const Squares = ({ all, made }: Making) => (
  <span className="squares" aria-hidden>
    {Array.from({ length: Math.min(all, MOST_SQUARES) }, (_, i) => (
      <i key={i} data-is={i < made ? 'there' : undefined} />
    ))}
  </span>
)
