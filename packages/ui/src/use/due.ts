// Their timers, alarms and reminders, and the ones from the first minute, which belong to this device and need no account.
import { asFault } from '@kakite/core/faults'
import { dueAt, everyOf, isDue, isDueKind, leftOf, type DueKind } from '@kakite/core/kept/due'
import type { Mine } from '@kakite/core/kept/kept'
import { isRoutine } from '@kakite/core/kept/routine'
import type { Change } from '@kakite/core/kept/thing'
import { DUE_FOR_MS, dueId } from '@kakite/core/now/wants'
import { useEffect, useEffectEvent, useMemo } from 'react'
import { device } from '../engine/device.ts'
import { SECONDS_MS, useClock } from './clock.ts'
import { useNote } from './note.ts'
import { useTurns } from './now.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'
import { useSave, useThings } from './things.ts'

export type One = Mine & { kind: DueKind }
/** What Kakite does for them at its time lies with the clocks, and never rings. */
export type Routine = Mine & { kind: 'routine' }
export type Timed = One | Routine
export const isTimed = (one: Mine): one is Timed => isDueKind(one) || isRoutine(one)

export function useDue() {
  const { things } = useThings(),
    practice = useStore(useEngine().practice.all)
  return useMemo(() => [...practice, ...things].filter(isDueKind), [practice, things])
}
/** One that's set, by its name. Nothing, once it's taken away. */
export function useIsSet(id: string | undefined): Timed | undefined {
  const { things } = useThings(),
    due = useDue()
  return [...due, ...things.filter(isRoutine)].find((one) => one.id === id)
}
/** Changed, and kept where it was. */
export function useKeepsDue() {
  const { practice } = useEngine(),
    save = useSave(),
    tell = useNote()
  return (change: Change) => {
    if (practice.has(change.id)) return practice.save(change)
    void save(change).catch((error) => tell({ words: asFault(error).says }))
  }
}
/** When each of them comes, for whoever decides what comes up. */
export function useSaysWhatsDue() {
  const { first } = useEngine(),
    all = useDue(),
    // Yesterday's nobody stopped: today it comes again, and nothing but the clock says so.
    now = useClock(all.some((one) => everyOf(one) && isDue(one)) ? SECONDS_MS : undefined),
    due = JSON.stringify(
      all.flatMap((one) => {
        const at = dueAt(one, now)
        return at === undefined ? [] : [{ id: one.id, at, is: one.kind }]
      }),
    ),
    says = useEffectEvent((them: string) => first.put({ due: JSON.parse(them) }))
  useEffect(() => says(due), [due])
}

/** It's time, and it's its turn. On a Mac that's only at the notch, which is over everything. `isOpened`: it lay there, and they pressed it. */
export function useIsUp(): { one: One; isOpened: boolean } | undefined {
  const { card } = useTurns(),
    all = useDue(),
    { opened } = useEngine().due,
    wanted = useStore(opened)
  if (!card || device().over?.isHere === false) return undefined
  const its = (isThis: (one: One, at: number) => boolean) =>
    all.find((one) => {
      const at = dueAt(one)
      return at !== undefined && isThis(one, at)
    })
  const pressed = card.id === `open:${wanted}` ? its(({ id }) => id === wanted) : undefined,
    one = pressed ?? its(({ id }, at) => dueId({ id, at }) === card.id)
  return one && { one, isOpened: Boolean(pressed) }
}

/** What runs, and what rang and still lies there. Not the one whose card is in front. */
export function useLyingDue() {
  const { first, due } = useEngine(),
    isNew = useStore(due.isNew),
    all = useDue(),
    front = useIsUp()?.one.id,
    some = all.some((one) => one.kind === 'timer' || dueAt(one) !== undefined),
    now = useClock(some ? SECONDS_MS : undefined)
  const lies = (one: One) => {
    const at = dueAt(one)
    if (at === undefined || !isDue(one, now)) return false
    // Whoever comes next, or waits until the hands are down, still comes by itself.
    const stands = first.stands(dueId({ id: one.id, at }))
    return stands === 'gone' || (stands !== 'has' && one.kind !== 'reminder' && now >= at + DUE_FOR_MS)
  }
  return {
    now,
    /** The next one to be done comes first. */
    runs: all
      .filter((one) => one.kind === 'timer' && ![isNew, front].includes(one.id) && !isDue(one, now))
      .toSorted((a, b) => leftOf(a, now) - leftOf(b, now)),
    lies: all.filter((one) => one.id !== front && lies(one)),
  }
}
