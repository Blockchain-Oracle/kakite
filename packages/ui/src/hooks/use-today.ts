import { useSyncExternalStore } from 'react'
import { dayOf } from '@app/core/memory/find'

const LOOKS_EVERY_MS = 60_000
const tick = (listener: () => void) => {
  const timer = setInterval(listener, LOOKS_EVERY_MS)
  return () => clearInterval(timer)
}
const today = () => dayOf(Date.now())
const hour = () => new Date().getHours()

/** Today, wherever they are, and it changes at midnight. Unset on a page that's built ahead of time. */
export const useToday = () => useSyncExternalStore(tick, today, () => '')
/** The hour it is, from 0 to 23. */
export const useHour = () => useSyncExternalStore(tick, hour, () => 0)
