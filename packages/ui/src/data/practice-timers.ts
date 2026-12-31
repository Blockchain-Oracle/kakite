// A first-visit timer belongs to this window. Use Kakite's normal clock,
// pause and ring controls without creating an account or syncing the request.
import { useSyncExternalStore } from 'react'
import { newTimer } from '@kakite/core/timers'
import type { Body } from '@kakite/core/things'
import { whenLeft } from './me.ts'
import type { Of } from './things.ts'

const practiceId = 'practice-'
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
let clocks: Of<'timer'>[] = []
const snapshot = () => clocks
const update = (next: Of<'timer'>[]) => {
  clocks = next
  listeners.forEach((listener) => listener())
}
if (typeof window !== 'undefined') whenLeft(() => update([]))
export const usePracticeTimers = () => useSyncExternalStore(subscribe, snapshot, snapshot)

export function startPracticeTimer(ms: number, name: string) {
  const original = newTimer(ms, name)
  const timer = { ...original, id: practiceId + original.id }
  update([...clocks, { ...timer, kind: 'timer', body: timer.body as Body<'timer'>, waiting: false }])
  return () => update(clocks.filter((one) => one.id !== timer.id))
}
export function changePracticeTimer(id: string, body?: Body<'timer'>) {
  if (!id.startsWith(practiceId)) return false
  update(clocks.flatMap((timer) => (timer.id !== id ? [timer] : body ? [{ ...timer, body }] : [])))
  return true
}
