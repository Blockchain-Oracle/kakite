// Their timers, alarms and reminders, and the ones from the first minute, which belong to this device and need no account.
import { asFault } from '@kakite/core/faults'
import { dueAt, isDueKind } from '@kakite/core/kept/due'
import type { Change } from '@kakite/core/kept/thing'
import { useEffect, useEffectEvent, useMemo } from 'react'
import { useNote } from './note.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'
import { useSave, useThings } from './things.ts'

export function useDue() {
  const { things } = useThings(),
    practice = useStore(useEngine().practice.all)
  return useMemo(() => [...practice, ...things].filter(isDueKind), [practice, things])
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
    due = JSON.stringify(
      useDue().flatMap((one) => {
        const at = dueAt(one)
        return at === undefined ? [] : [{ id: one.id, at, is: one.kind }]
      }),
    ),
    says = useEffectEvent((all: string) => first.put({ due: JSON.parse(all) }))
  useEffect(() => says(due), [due])
}
