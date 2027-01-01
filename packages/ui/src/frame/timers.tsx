// Timers. They're the same on every device, and at the end the whole screen lights up, because a sound is no use here.
import { useAudience } from '../look/audience.ts'
import { asFault } from '@kakite/core/faults'
import { nextOf, type Body } from '@kakite/core/things'
import { isRinging, leftOf } from '@kakite/core/timers'
import { Pause, Play, Timer, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { asChange, type Of } from '@kakite/core/kept/kept'
import { useKind, useSave } from '../use/things.ts'
import { timeOf } from '../parts/when.ts'
import { keepsBuzzing } from '../engine/buzz.ts'
import { useNote } from '../use/note.ts'
import { useTurns } from '../use/now.ts'
import { useEngine } from '../use/provider.tsx'
import { useClock } from '../use/clock.ts'
import { useTimers } from '../use/timers.ts'

const TICKS_MS = 250,
  BUZZES_MS = 2_000,
  MORE_MS = 5 * 60_000

/** 1:05:09, or 12:00, or 0:07. */
export function clockOf(ms: number) {
  const all = Math.ceil(ms / 1_000),
    hours = Math.floor(all / 3_600),
    minutes = Math.floor((all % 3_600) / 60),
    seconds = String(all % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}
const nameOf = ({ words }: Of<'timer'>) => (words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Timer')

function useTimer(timer: Of<'timer'>) {
  const { practiceTimers } = useEngine(),
    save = useSave(),
    tell = useNote(),
    { long, left } = timer.body
  const keep = (to: { gone: true } | { body: Body<'timer'> }) => {
    if (practiceTimers.change(timer.id, 'body' in to ? to.body : undefined)) return
    void save(nextOf(asChange(timer), to)).catch((error) => tell({ words: asFault(error).says }))
  }
  return {
    stop: () => keep({ gone: true }),
    more: () => keep({ body: { ends: new Date(Date.now() + MORE_MS).toISOString(), long } }),
    hold: () =>
      keep({
        body:
          left === undefined
            ? { ...timer.body, left: Math.max(1, Math.round(leftOf(timer.body))) }
            : { ends: new Date(Date.now() + left).toISOString(), long },
      }),
    isHeld: left !== undefined,
  }
}

/** All that run, the one that ends first on top. */
export const Timers = () => <TimerList things={useTimers()} />
export function TimerList({ things }: { things: Of<'timer'>[] }) {
  const now = useClock(things.length ? TICKS_MS : undefined)
  if (!things.length) return null
  return (
    <ul className="timers">
      {things
        .toSorted((a, b) => leftOf(a.body, now) - leftOf(b.body, now))
        .map((one) => (
          <Line key={one.id} timer={one} now={now} />
        ))}
    </ul>
  )
}
function Line({ timer, now }: { timer: Of<'timer'>; now: number }) {
  const { stop, hold, isHeld } = useTimer(timer),
    name = nameOf(timer),
    isOver = isRinging(timer.body, now)
  return (
    <li>
      <Timer size={21} aria-hidden />
      <b>{name}</b>
      <time>{isOver ? `Ended at ${timeOf(timer.body.ends)}` : clockOf(leftOf(timer.body, now))}</time>
      {!isOver && (
        <button
          type="button"
          className="btn plain round"
          aria-label={isHeld ? `Go on with “${name}”` : `Hold “${name}”`}
          onClick={hold}
        >
          {isHeld ? <Play size={19} aria-hidden /> : <Pause size={19} aria-hidden />}
        </button>
      )}
      <button type="button" className="btn plain round" aria-label={`Stop “${name}”`} onClick={stop}>
        <X size={20} aria-hidden />
      </button>
    </li>
  )
}

/** Just started: how long it still has, in the black shape. */
export function TimerIn({ id }: { id: string }) {
  const { things } = useKind('timer'),
    one = things.find((timer) => timer.id === id),
    now = useClock(TICKS_MS)
  return one ? <span className="clock">{clockOf(leftOf(one.body, now))}</span> : null
}

/** It has ended, and it's its turn. This is over everything, in every place. */
export function Rings() {
  const { card } = useTurns(),
    its = useTimers().find(({ id }) => id === card?.id)
  return its ? <Ring key={its.id} timer={its} /> : null
}
function Ring({ timer }: { timer: Of<'timer'> }) {
  const { quiet } = useAudience()
  const { stop, more } = useTimer(timer),
    name = quiet ? 'Timer' : nameOf(timer),
    first = useRef<HTMLButtonElement>(null)
  useEffect(() => first.current?.focus(), [])
  // The phone can lie face down. So it goes on buzzing until they stop it.
  useEffect(() => keepsBuzzing(BUZZES_MS), [])
  return (
    <div
      className="rings"
      data-compact={quiet ? '' : undefined}
      role="alertdialog"
      aria-modal="true"
      aria-label={`${name}: time’s up`}
    >
      <h1>{name === 'Timer' ? 'Time’s up' : name}</h1>
      <div className="gap">
        <button type="button" ref={first} className="btn" onClick={stop}>
          Stop
        </button>
        <button type="button" className="btn plain" onClick={more}>
          5 more minutes
        </button>
      </div>
    </div>
  )
}
