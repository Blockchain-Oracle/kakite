// What's set and still to come, the next one on top: a timer with its time, an alarm and a reminder with theirs, and what Kakite does again and again.
import { routineName } from '@kakite/core/deeds/again'
import { dueAt, everyOf, heldOrOn, isDue, leftOf } from '@kakite/core/kept/due'
import { saysEvery } from '@kakite/core/kept/every'
import { off } from '@kakite/core/kept/off'
import { pausedOrOn, routineOf } from '@kakite/core/kept/routine'
import { asChange, type Mine } from '@kakite/core/kept/kept'
import { lookoutOf } from '@kakite/core/kept/lookout'
import { whenAgain, whichDay } from '@kakite/core/when'
import { AlarmClock, Bell, Pause, Play, Repeat, Timer, X } from 'lucide-react'
import { clockOf, sinceOf } from '../../moments/due-runs.tsx'
import { nameOf } from '../../moments/due.tsx'
import { SECONDS_MS, useClock } from '../../use/clock.ts'
import { useKeepsDue, type Timed } from '../../use/due.ts'
import { useNote } from '../../use/note.ts'
import { LookoutLine } from './lookout-line.tsx'

const ICONS = { timer: Timer, alarm: AlarmClock, reminder: Bell, routine: Repeat } satisfies Record<
  Timed['kind'],
  unknown
>
/** What's paused comes last: nobody knows when it comes. */
const waitsFor = (one: Timed, now: number) => {
  if (one.kind !== 'routine') return leftOf(one, now)
  const { at, paused } = routineOf(one)
  return paused ? Infinity : Date.parse(at) - now
}

/** `lookouts`: who they're waiting for. Nobody knows when that is, so they stand below, and who wrote already stands on top of them. */
export function DueList({ things, lookouts }: { things: Timed[]; lookouts: Mine[] }) {
  const waiting = things.filter((one) => ['timer', 'routine'].includes(one.kind) || dueAt(one) !== undefined),
    now = useClock(waiting.length ? SECONDS_MS : undefined)
  if (!waiting.length && !lookouts.length) return null
  return (
    <ul className="due">
      {waiting
        .toSorted((a, b) => waitsFor(a, now) - waitsFor(b, now))
        .map((one) => (
          <Line key={one.id} one={one} now={now} />
        ))}
      {lookouts
        .toSorted((a, b) => Number(Boolean(lookoutOf(b).came)) - Number(Boolean(lookoutOf(a).came)))
        .map((one) => (
          <LookoutLine key={one.id} one={one} />
        ))}
    </ul>
  )
}
function Line({ one, now }: { one: Timed; now: number }) {
  const keep = useKeepsDue(),
    tell = useNote(),
    isRoutine = one.kind === 'routine',
    name = isRoutine ? routineName(one.words) : nameOf(one),
    every = isRoutine ? routineOf(one).every : everyOf(one),
    at = isRoutine ? Date.parse(routineOf(one).at) : dueAt(one, now),
    isHeld = isRoutine ? Boolean(routineOf(one).paused) : at === undefined,
    isOver = !isRoutine && isDue(one, now),
    Icon = ICONS[one.kind]
  const drops = () => {
    const { change, says } = off(asChange(one), now)
    keep(change)
    // It would have come for weeks, so one wrong press doesn't end it for good.
    if (every) tell({ words: says, undo: () => keep({ ...asChange(one), madeAt: new Date().toISOString() }) })
  }
  const time =
    isOver && !isRoutine
      ? sinceOf(one)
      : one.kind === 'timer'
        ? clockOf(leftOf(one, now))
        : isHeld
          ? 'Paused'
          : // Its hour stands under its name already.
            (every ? whichDay : whenAgain)(new Date(at ?? now).toISOString())
  return (
    <li>
      <Icon size={21} aria-hidden />
      <span>
        <b dir="auto">{name}</b>
        {every && <small>{saysEvery(every)}</small>}
      </span>
      <time>{time}</time>
      {(isRoutine || (one.kind === 'timer' && !isOver)) && (
        <button
          type="button"
          className="btn plain round"
          aria-label={isHeld ? `Go on with “${name}”` : `Hold “${name}”`}
          onClick={() => keep((isRoutine ? pausedOrOn : heldOrOn)(asChange(one)))}
        >
          {isHeld ? <Play size={19} aria-hidden /> : <Pause size={19} aria-hidden />}
        </button>
      )}
      <button
        type="button"
        className="btn plain round"
        aria-label={`${one.kind === 'reminder' && !every ? 'Done' : 'Stop'} “${name}”`}
        onClick={drops}
      >
        <X size={20} aria-hidden />
      </button>
    </li>
  )
}
