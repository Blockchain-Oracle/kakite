// Timers, alarms and reminders. They're the same on every device. A timer and an alarm light up the whole screen at the end, because a sound is no use here. A reminder only says what there is to do.
import { againIn, asOver, dueAt, heldOrOn, isDue, leftOf, type DueKind } from '@kakite/core/kept/due'
import { asChange, type Mine } from '@kakite/core/kept/kept'
import type { Change } from '@kakite/core/kept/thing'
import { asWritten } from '@kakite/core/kept/thing'
import { AlarmClock, Bell, Pause, Play, Timer, X } from 'lucide-react'
import { useEffect, useRef, type RefObject } from 'react'
import { keepsBuzzing } from '../engine/buzz.ts'
import { useAudience } from '../look/audience.ts'
import { Reply } from '../parts/reply.tsx'
import { timeOf, whenAgain } from '@kakite/core/when'
import { useClock } from '../use/clock.ts'
import { useDue, useKeepsDue } from '../use/due.ts'
import { useTurns } from '../use/now.ts'

const TICKS_MS = 250,
  BUZZES_MS = 2_000,
  A_MINUTE_MS = 60_000
type One = Mine & { kind: DueKind }
/** What each of them is called without a name of its own, and how much later it comes again. */
const LOOKS = {
  timer: { Icon: Timer, name: 'Timer', over: 'Time’s up', again: 5, later: '5 more minutes', ends: 'Stop' },
  alarm: { Icon: AlarmClock, name: 'Alarm', over: 'Alarm', again: 10, later: 'In 10 minutes', ends: 'Stop' },
  reminder: { Icon: Bell, name: 'Reminder', over: 'Reminder', again: 10, later: 'In 10 minutes', ends: 'Done' },
} as const satisfies Record<DueKind, object>

/** 1:05:09, or 12:00, or 0:07. */
export function clockOf(ms: number) {
  const all = Math.ceil(ms / 1_000),
    hours = Math.floor(all / 3_600),
    minutes = Math.floor((all % 3_600) / 60),
    seconds = String(all % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}
const iso = (ms: number | undefined) => new Date(ms ?? Date.now()).toISOString()
const nameOf = ({ words, kind }: Pick<One, 'words' | 'kind'>) => (words ? asWritten(words) : LOOKS[kind].name)

function useOne(one: One) {
  const keep = useKeepsDue(),
    its = () => asChange(one)
  return {
    over: () => keep(asOver(its())),
    later: () => keep(againIn(its(), LOOKS[one.kind].again * A_MINUTE_MS)),
    hold: () => keep(heldOrOn(its())),
    isHeld: dueAt(one) === undefined,
  }
}

/** All that are still to come, the next one on top. */
export const AllDue = () => <DueList things={useDue()} />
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
  const { over, hold, isHeld } = useOne(one),
    name = nameOf(one),
    { Icon, ends } = LOOKS[one.kind],
    isOver = isDue(one, now),
    at = iso(dueAt(one))
  return (
    <li>
      <Icon size={21} aria-hidden />
      <b>{name}</b>
      <time>
        {isOver
          ? `${one.kind === 'timer' ? 'Ended at' : 'Since'} ${timeOf(at)}`
          : one.kind === 'timer'
            ? clockOf(leftOf(one, now))
            : whenAgain(at)}
      </time>
      {one.kind === 'timer' && !isOver && (
        <button
          type="button"
          className="btn plain round"
          aria-label={isHeld ? `Go on with “${name}”` : `Hold “${name}”`}
          onClick={hold}
        >
          {isHeld ? <Play size={19} aria-hidden /> : <Pause size={19} aria-hidden />}
        </button>
      )}
      <button type="button" className="btn plain round" aria-label={`${ends} “${name}”`} onClick={over}>
        <X size={20} aria-hidden />
      </button>
    </li>
  )
}

/** Just set, in the black shape. It's there already, so all that can be done is take it back. */
export function JustSet({ one, undo, done }: { one: Change & { kind: DueKind }; undo: () => void; done: () => void }) {
  const now = useClock(TICKS_MS),
    its = useDue().find(({ id }) => id === one.id) ?? one,
    isTimer = one.kind === 'timer'
  return (
    <Reply
      small={isTimer && !one.words ? 'Your timer' : nameOf(one)}
      done={done}
      more={
        <div className="gap">
          <button type="button" className="dark white" onClick={done}>
            Good
          </button>
          <button
            type="button"
            className="dark"
            onClick={() => {
              done()
              undo()
            }}
          >
            Undo
          </button>
        </div>
      }
    >
      <span className="clock">{isTimer ? clockOf(leftOf(its, now)) : whenAgain(iso(dueAt(its)))}</span>
    </Reply>
  )
}

/** It's time, and it's its turn. This is over everything, in every place. */
export function Rings() {
  const { card } = useTurns(),
    its = useDue().find(({ id }) => id === card?.id)
  return its ? <Ring key={its.id} one={its} /> : null
}
function Ring({ one }: { one: One }) {
  const { quiet } = useAudience(),
    { over, later } = useOne(one),
    { kind, words } = one,
    { over: unnamed, later: more, ends } = LOOKS[kind],
    at = timeOf(iso(dueAt(one))),
    isAlarm = kind === 'alarm',
    its = quiet || !words ? '' : asWritten(words),
    title = isAlarm ? at : its || unnamed,
    under = isAlarm ? its : kind === 'reminder' ? `Your reminder, ${at}` : '',
    first = useRef<HTMLButtonElement>(null)
  useFocusOnce(first)
  // The phone can lie face down. So it goes on buzzing until they stop it.
  useEffect(() => keepsBuzzing(BUZZES_MS), [])
  return (
    <div
      className="rings"
      data-compact={quiet || kind === 'reminder' ? '' : undefined}
      data-calm={kind === 'reminder' ? '' : undefined}
      role="alertdialog"
      aria-modal="true"
      aria-label={[title, under].filter(Boolean).join(', ')}
    >
      <h1>{title}</h1>
      {under && <p>{under}</p>}
      <div className="gap">
        <button type="button" ref={first} className="btn" onClick={over}>
          {ends}
        </button>
        <button type="button" className="btn plain" onClick={later}>
          {more}
        </button>
      </div>
    </div>
  )
}
const useFocusOnce = (on: RefObject<HTMLElement | null>) => useEffect(() => on.current?.focus(), [on])
