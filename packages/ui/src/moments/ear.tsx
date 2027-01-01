// What goes on while they do something else, in a small shape of its own beside the notch: a timer with its time, a job with what it's at, what waits for them.
// Two with their names, and the rest as a number. Pressing one brings it under the notch. Nothing of it while somebody else sees this screen.
import { dueAt, leftOf } from '@kakite/core/kept/due'
import { makingIn } from '@kakite/core/kept/how-far'
import { isOpen, type Job } from '@kakite/core/kept/job'
import { useEffect, type ReactNode } from 'react'
import { useLyingDue } from '../use/due.ts'
import { useIsSeen } from '../use/is-seen.ts'
import { useEngine } from '../use/provider.tsx'
import { JobMark } from '../parts/saved-mark.tsx'
import { clockOf, shareLeft } from './due-runs.tsx'
import { clockOfDue, DuePicture, nameOf } from './due.tsx'

const MOST = 2
type One = {
  id: string
  picture: ReactNode
  name: string
  digits?: string
  /** How much is left, from 1 to 0. Without it the line runs, as long as it's at it. */ left?: number
  /** It's done, or waits for them: nothing runs. */ isResting?: boolean
  opens: () => void
}

export function Ear({
  jobs,
  isNarrow,
  shows,
  look,
  list,
}: {
  /** What goes on besides what hangs there. */ jobs: readonly Job[]
  /** The shape itself is wide open, so there's room for one. */ isNarrow: boolean
  shows: (is: boolean) => void
  look: (job: string) => void
  /** All of them, under the notch. */ list: () => void
}) {
  const { due } = useEngine(),
    { runs, lies, now } = useLyingDue(),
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
        ...jobs.map((job) => ({
          id: job.id,
          picture: <JobMark job={job} />,
          // There's only room for a few words, and what's being made has a name already.
          name: makingIn(job)?.name ?? job.asked,
          isResting: !isOpen(job) || job.stands !== 'going',
          opens: () => look(job.id),
        })),
      ]
  const most = isNarrow ? 1 : MOST,
    shown = all.slice(0, most),
    more = all.length - shown.length,
    isThere = all.length > 0
  useEffect(() => shows(isThere), [shows, isThere])
  if (!isThere) return null
  return (
    <ul className="ear" aria-label="Also going on">
      {shown.map(({ id, picture, name, digits, left, isResting, opens }) => (
        <li key={id}>
          <button
            type="button"
            data-rests={isResting && left === undefined ? '' : undefined}
            data-left={left === undefined ? undefined : ''}
            style={left === undefined ? undefined : { ['--left' as string]: left }}
            onClick={opens}
          >
            <span className="ear-picture">{picture}</span>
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
