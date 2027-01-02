// What goes on while they do something else, in a small shape of its own beside the notch: a timer with its time, a job with what it's at, what waits for them.
// Two with their names, and the rest as a number. Pressing one brings it under the notch. Nothing of it while somebody else sees this screen.
import { dueAt, leftOf } from '@kakite/core/kept/due'
import { isWorking, type Job } from '@kakite/core/kept/job'
import { nameOfJob } from '@kakite/core/kept/made'
import { countOf, hasAnswered, namesIn } from '@kakite/core/inbox/round'
import { answeredSays, nameOfRound } from '@kakite/core/inbox/round-says'
import { useEffect, type ReactNode } from 'react'
import { useLyingDue } from '../use/due.ts'
import { useIsSeen } from '../use/is-seen.ts'
import { useEngine } from '../use/provider.tsx'
import { useLyingRounds, type MyRound } from '../use/rounds.ts'
import { useThings } from '../use/things.ts'
import { Faces } from '../parts/faces.tsx'
import { JobPicture } from '../parts/job-picture.tsx'
import { clockOf, shareLeft } from './due-runs.tsx'
import { clockOfDue, DuePicture, nameOf } from './due.tsx'

const MOST = 2
type One = {
  id: string
  picture: ReactNode
  /** Several people, so they aren't in one circle. */ isFaces?: boolean
  /** Its whole name, where a few letters stand for it. */ says?: string
  name: string
  digits?: string
  /** How much is left, from 1 to 0. Without it the line runs, as long as it's at it. */ left?: number
  /** It's done, or waits for them: nothing runs. */ isResting?: boolean
  /** That's new, and it comes down in a moment. */ isNews?: boolean
  opens: () => void
}

export function Ear({
  jobs,
  isNarrow,
  shows,
  look,
  round,
  front = [],
  list,
}: {
  /** What goes on besides what hangs there. */ jobs: readonly { job: Job; isNews: boolean }[]
  /** The shape itself is wide open, so there's room for one. */ isNarrow: boolean
  shows: (is: boolean) => void
  look: (job: string) => void
  round: (round: MyRound) => void
  /** The jobs of what hangs at the notch, so it doesn't stand beside it too. */ front?: readonly (string | undefined)[]
  /** All of them, under the notch. */ list: () => void
}) {
  const { due } = useEngine(),
    { files } = useThings(),
    { runs, lies, now } = useLyingDue(),
    { fresh } = useLyingRounds(),
    isSeen = useIsSeen()
  const all: One[] = isSeen
    ? []
    : [
        ...lies.map((one) => ({
          id: one.id,
          picture: <DuePicture one={one} />,
          name: one.kind === 'reminder' ? nameOf(one) : `${nameOf(one)}, ${clockOfDue(one)}`,
          isResting: true,
          opens: () => due.open(one.id),
        })),
        ...runs.map((one) => ({
          id: one.id,
          picture: <DuePicture one={one} />,
          name: nameOf(one),
          digits: clockOf(leftOf(one, now)),
          left: shareLeft(one, now),
          isResting: dueAt(one) === undefined,
          opens: list,
        })),
        ...fresh
          .filter(({ asked: [one] }) => !front.includes(one?.group))
          .map((one) => ({
            id: one.id,
            picture: <Faces names={namesIn(one)} has={one.asked.map(hasAnswered)} />,
            isFaces: true,
            name: countOf(one),
            says: `${answeredSays(one)}, ${nameOfRound(one)}`,
            isResting: true,
            opens: () => round(one),
          })),
        ...jobs.map(({ job, isNews }) => ({
          id: job.id,
          picture: <JobPicture job={job} files={files} />,
          // There's only room for a few words, and what's being made has a name already.
          name: nameOfJob(job, files),
          isResting: !isWorking(job),
          isNews,
          opens: () => look(job.id),
        })),
      ].toSorted((a: One, b: One) => Number(Boolean(b.isNews)) - Number(Boolean(a.isNews)))
  const most = isNarrow ? 1 : MOST,
    shown = all.slice(0, most),
    more = all.length - shown.length,
    isThere = all.length > 0
  useEffect(() => shows(isThere), [shows, isThere])
  if (!isThere) return null
  return (
    <ul className="ear" aria-label="Also going on">
      {shown.map(({ id, picture, isFaces, says, name, digits, left, isResting, isNews, opens }) => (
        <li key={id} data-news={isNews ? '' : undefined}>
          <button
            type="button"
            aria-label={says}
            data-rests={isResting && left === undefined ? '' : undefined}
            data-left={left === undefined ? undefined : ''}
            style={left === undefined ? undefined : { ['--left' as string]: left }}
            onClick={opens}
          >
            {isFaces ? picture : <span className="ear-picture">{picture}</span>}
            <span className="ear-name">{name}</span>
            {digits && <span className="ear-digits">{digits}</span>}
          </button>
        </li>
      ))}
      {more > 0 && (
        <li>
          <button type="button" data-rests="" aria-label={`${more} more`} onClick={list}>
            +{more}
          </button>
        </li>
      )}
    </ul>
  )
}
