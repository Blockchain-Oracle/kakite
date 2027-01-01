// Their timers, and the ones from the first minute, which belong to this device and need no account.
import { useEffect, useEffectEvent } from 'react'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'
import { useKind } from './things.ts'

export function useTimers() {
  const { things } = useKind('timer'),
    practice = useStore(useEngine().practiceTimers.all)
  return [...practice, ...things]
}
/** When each of them ends, for whoever decides what comes up. A held one doesn't end. */
export function useSaysWhatsDue() {
  const { first } = useEngine(),
    due = JSON.stringify(
      useTimers()
        .filter(({ body }) => body.left === undefined)
        .map(({ id, body }) => ({ id, at: Date.parse(body.ends), is: 'timer' })),
    ),
    says = useEffectEvent((all: string) => first.put({ due: JSON.parse(all) }))
  useEffect(() => says(due), [due])
}
