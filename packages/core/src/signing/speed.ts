// How good the internet is right now, as far as this device can tell. It's asked before you sign, so nobody is told after.
import { SLOW, SPEED_KNOWN_FOR_MS } from './numbers.ts'

/** What the last thing we sent showed. It's truer than what the browser guesses. */
let last: { slow: boolean; at: number } | undefined

export const sentAt = (bytes: number, ms: number) => {
  // A small piece says nothing: most of its time is the way there and back.
  if (bytes >= SLOW.leastBytes)
    last = { slow: (bytes * 8_000) / Math.max(1, ms) < SLOW.bitsASecond, at: performance.now() }
}
export const heldBack = (slow: boolean) => {
  last = { slow, at: performance.now() }
}

export function isSlow() {
  if (last && performance.now() - last.at < SPEED_KNOWN_FOR_MS) return last.slow
  // Only Chrome and what's made from it know this one. Its guess in megabits is often wrong just after opening, so that one isn't used.
  return (
    ((navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType ?? '4g') !== '4g'
  )
}
