// Timers. They're the same on every device, and at the end the whole screen lights up, because a sound is no use here.
import { useAudience } from '../look/audience.ts'
import { asFault } from '@kakite/core/faults'
import { nextOf, type Body } from '@kakite/core/things'
import { isRinging, leftOf } from '@kakite/core/timers'
import { Pause, Play, Timer, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { asChange, type Of } from '@kakite/core/kept/kept'
import { useKind, useSave } from '../use/things.ts'
import { timeOf } from '../parts/when.ts'
import { buzz } from './needs-you.tsx'
import { changePracticeTimer, usePracticeTimers } from '../data/practice-timers.ts'
import { useNote } from '../use/note.ts'

const TICKS_MS = 250,
  BUZZES_MS = 2_000,
  MORE_MS = 5 * 60_000
/** Longer ago than this, it's only said on Home. Nobody wants a screen that lights up for yesterday's pasta. */
const RINGS_FOR_MS = 10 * 60_000

function useNow(isOn: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!isOn) return
    const timer = setInterval(() => setNow(Date.now()), TICKS_MS)
    return () => clearInterval(timer)
  }, [isOn])
  return now
}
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
  const save = useSave(),
    tell = useNote(),
    { long, left } = timer.body
  const keep = (to: { gone: true } | { body: Body<'timer'> }) => {
    if (changePracticeTimer(timer.id, 'body' in to ? to.body : undefined)) return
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
export function Timers() {
  const { things } = useKind('timer')
  return <TimerList things={[...usePracticeTimers(), ...things]} />
}
export function TimerList({ things }: { things: Of<'timer'>[] }) {
  const now = useNow(things.length > 0)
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
    now = useNow(true)
  return one ? <span className="clock">{clockOf(leftOf(one.body, now))}</span> : null
}

/** It has ended. This is over everything, in every place. */
export function Rings({ shows }: { shows?: (is: boolean) => void }) {
  const { things } = useKind('timer')
  return <Ringing things={[...usePracticeTimers(), ...things]} shows={shows} />
}
export function PracticeRings() {
  return <Ringing things={usePracticeTimers()} />
}
function Ringing({ things, shows }: { things: Of<'timer'>[]; shows?: ((is: boolean) => void) | undefined }) {
  const now = useNow(things.length > 0),
    [first] = things.filter(({ body }) => isRinging(body, now) && now - Date.parse(body.ends) < RINGS_FOR_MS)
  const is = Boolean(first)
  useEffect(() => shows?.(is), [shows, is])
  return first ? <Ring key={first.id} timer={first} /> : null
}
function Ring({ timer }: { timer: Of<'timer'> }) {
  const { quiet } = useAudience()
  const { stop, more } = useTimer(timer),
    name = quiet ? 'Timer' : nameOf(timer),
    first = useRef<HTMLButtonElement>(null)
  useEffect(() => first.current?.focus(), [])
  // The phone can lie face down. So it goes on buzzing until they stop it.
  useEffect(() => {
    buzz()
    const again = setInterval(buzz, BUZZES_MS)
    return () => {
      clearInterval(again)
      buzz([0])
    }
  }, [])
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
