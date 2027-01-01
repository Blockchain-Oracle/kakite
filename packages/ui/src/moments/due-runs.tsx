// Just set, and what runs or lies there meanwhile: the line that says it's set, and the list of all of them with their Stop.
import { asOver, dueAt, everyOf, heldOrOn, isDue, leftOf, type DueKind } from '@kakite/core/kept/due'
import { saysEvery, saysNext } from '@kakite/core/kept/every'
import { routineOf } from '@kakite/core/kept/routine'
import { asChange } from '@kakite/core/kept/kept'
import type { Body, Change } from '@kakite/core/kept/thing'
import { dayOf, timeOf } from '@kakite/core/when'
import { useEffect } from 'react'
import { device } from '../engine/device.ts'
import { Thing } from '../parts/thing.tsx'
import { SECONDS_MS, useClock } from '../use/clock.ts'
import { useIsSet, useKeepsDue, useLyingDue, type One, type Timed } from '../use/due.ts'
import { useEngine } from '../use/provider.tsx'
import { usePasses } from '../use/passes.ts'
import { useSignedAnswers } from './signed-answers.ts'
import { DuePicture, nameOf } from './due.tsx'

const /** They look at it once, and it goes to where it runs. */ SET_MS = 6_000,
  LISTED_MS = 20_000

/** 1:05:09, or 12:00, or 0:07. */
export function clockOf(ms: number) {
  const all = Math.ceil(ms / 1_000),
    hours = Math.floor(all / 3_600),
    minutes = Math.floor((all % 3_600) / 60),
    seconds = String(all % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}
/** How much of it is still to come, from 1 to 0. */
export const shareLeft = (one: One, now: number) => Math.min(1, leftOf(one, now) / (one.body as Body<'timer'>).long)

/** Only "tomorrow" and a day further away are said: today is what everybody thinks of. */
function whenOf(at: string) {
  const day = dayOf(at),
    tomorrow = dayOf(new Date(Date.now() + 86_400_000).toISOString())
  return day === 'Today' ? timeOf(at) : `${day === tomorrow ? 'tomorrow' : day} ${timeOf(at)}`
}
/** What it can't do here. Nobody may sleep on, because they believed it would wake them. */
function small(kind: DueKind, at: string) {
  const isMac = device().over !== undefined
  if (kind === 'alarm') return isMac ? 'A closed Mac can’t wake you' : 'A closed tab can’t wake you'
  if (kind === 'timer') return isMac ? 'It starts now' : 'Leave this tab open. A closed tab can’t call you'
  return dayOf(at) === 'Today'
    ? isMac
      ? 'Today, on this Mac'
      : 'Today. Leave this tab open'
    : isMac
      ? 'On this Mac'
      : 'Leave this tab open then'
}

/** What's set, and the one thing about it that they'd want to know. */
function saysSet(one: Timed, now: number) {
  if (one.kind === 'routine') {
    const { every, at: next } = routineOf(one)
    return { says: saysEvery(every), small: saysNext(next) }
  }
  const at = new Date(dueAt(one) ?? now).toISOString(),
    every = everyOf(one)
  if (!every)
    return {
      says: `${nameOf(one)}, ${one.kind === 'timer' ? clockOf(leftOf(one, now)) : whenOf(at)}`,
      small: small(one.kind, at),
    }
  return one.words
    ? { says: nameOf(one), small: saysEvery(every) }
    : { says: saysEvery(every), small: small(one.kind, at) }
}
/** It's there already, so all that can be done is take it back. */
export function JustSet({
  one,
  undo,
  done,
}: {
  one: Change & { kind: Timed['kind'] }
  undo: () => void
  done: () => void
}) {
  const its = useIsSet(one.id) ?? (one as unknown as Timed),
    now = useClock(one.kind === 'timer' ? SECONDS_MS : undefined),
    back = () => {
      done()
      undo()
    }
  const { isNew } = useEngine().due,
    { id } = one
  useEffect(() => {
    isNew.set(id)
    return () => isNew.set(undefined)
  }, [isNew, id])
  usePasses(SET_MS, done)
  useSignedAnswers([{ says: 'Undo', does: back }], false)
  return (
    <div className="just-set" role="status">
      <Thing picture={<DuePicture one={its} />} {...saysSet(its, now)} undo={back} />
    </div>
  )
}

/** All that run and all that rang, each with its own Stop. */
export function AlsoOn({
  done,
  isStill,
}: {
  done: () => void
  /** It stands on a page, and nothing takes it away. */ isStill?: boolean
}) {
  const { runs, lies, now } = useLyingDue(),
    { due } = useEngine(),
    keep = useKeepsDue(),
    all = [...lies, ...runs]
  usePasses(all.length ? (isStill ? undefined : LISTED_MS) : 0, done)
  return (
    <div className="also-on">
      {all.map((one) => {
        const name = nameOf(one),
          isOver = isDue(one, now),
          isHeld = dueAt(one) === undefined,
          isLast = all.length === 1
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
    </div>
  )
}
/** "It was done at 17:56", or since when a reminder waits. */
export function sinceOf(one: One) {
  const at = new Date(dueAt(one) ?? 0).toISOString(),
    day = dayOf(at),
    time = day === 'Today' ? timeOf(at) : `${timeOf(at)}, ${day.toLowerCase() === 'yesterday' ? 'yesterday' : day}`
  return one.kind === 'timer' ? `It was done at ${time}` : one.kind === 'alarm' ? `It was at ${time}` : `Since ${time}`
}
