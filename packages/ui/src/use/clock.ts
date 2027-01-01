// What time it is, for something on the screen that moves on by itself. The only clock a part has: what comes up and when is decided in `engine/first.ts`.
import { useEffect, useState } from 'react'

/** `everyMs`: without it the clock stands still. */
export function useClock(everyMs: number | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (everyMs === undefined) return
    const beat = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(beat)
  }, [everyMs])
  return now
}
