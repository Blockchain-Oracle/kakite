// What's set and still to come, the next one on top: a timer with its time, an alarm and a reminder with theirs.
import { asOver, dueAt, heldOrOn, isDue, leftOf, type DueKind } from '@kakite/core/kept/due'
import { asChange } from '@kakite/core/kept/kept'
import { whenAgain } from '@kakite/core/when'
import { AlarmClock, Bell, Pause, Play, Timer, X } from 'lucide-react'
import { clockOf, sinceOf } from '../../moments/due-runs.tsx'
import { nameOf } from '../../moments/due.tsx'
import { useClock } from '../../use/clock.ts'
import { useKeepsDue, type One } from '../../use/due.ts'

const TICKS_MS = 250,
  ICONS = { timer: Timer, alarm: AlarmClock, reminder: Bell } satisfies Record<DueKind, unknown>

export function DueList({ things }: { things: One[] }) {
  const waiting = things.filter((one) => one.kind === 'timer' || dueAt(one) !== undefined),
    now = useClock(waiting.length ? TICKS_MS : undefined)
  if (!waiting.length) return null
  return (
    <ul className="due">
      {waiting
        .toSorted((a, b) => leftOf(a, now) - leftOf(b, now))
        .map((one) => (
          <Line key={one.id} one={one} now={now} />
        ))}
    </ul>
  )
}
function Line({ one, now }: { one: One; now: number }) {
  const keep = useKeepsDue(),
    name = nameOf(one),
    at = dueAt(one),
    isHeld = at === undefined,
    isOver = isDue(one, now),
    isTimer = one.kind === 'timer',
    Icon = ICONS[one.kind]
  return (
    <li>
      <Icon size={21} aria-hidden />
      <b>{name}</b>
      <time>
        {isOver ? sinceOf(one) : isTimer ? clockOf(leftOf(one, now)) : whenAgain(new Date(at ?? now).toISOString())}
      </time>
      {isTimer && !isOver && (
        <button
          type="button"
          className="btn plain round"
          aria-label={isHeld ? `Go on with “${name}”` : `Hold “${name}”`}
          onClick={() => keep(heldOrOn(asChange(one)))}
        >
          {isHeld ? <Play size={19} aria-hidden /> : <Pause size={19} aria-hidden />}
        </button>
      )}
      <button
        type="button"
        className="btn plain round"
        aria-label={`${one.kind === 'reminder' ? 'Done' : 'Stop'} “${name}”`}
        onClick={() => keep(asOver(asChange(one)))}
      >
        <X size={20} aria-hidden />
      </button>
    </li>
  )
}
