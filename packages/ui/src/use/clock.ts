// What time it is, for something on the screen that moves on by itself. The only clock a part has: what comes up and when is decided in `engine/first.ts`.
import { useState, useSyncExternalStore } from 'react'

/** Everybody who looks as often shares one beat and reads the same time from it, so one timer never shows two times. */
type Beat = { now: () => number; hear: (tell: () => void) => () => void }
const beats = new Map<number, Beat>()

function newBeat(everyMs: number): Beat {
  const hearing = new Set<() => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const next = () => {
    timer = setTimeout(
      () => {
        next()
        for (const tell of hearing) tell()
      },
      everyMs - (Date.now() % everyMs),
    )
  }
  return {
    now: () => Math.floor(Date.now() / everyMs) * everyMs,
    hear(tell) {
      hearing.add(tell)
      if (hearing.size === 1) next()
      return () => {
        hearing.delete(tell)
        if (!hearing.size) clearTimeout(timer)
      }
    },
  }
}
function beatOf(everyMs: number) {
  const its = beats.get(everyMs) ?? newBeat(everyMs)
  beats.set(everyMs, its)
  return its
}
const silent = () => () => {}

/** `everyMs`: without it the clock stands still. */
export function useClock(everyMs: number | undefined) {
  const [still] = useState(() => Date.now()),
    beat = everyMs === undefined ? undefined : beatOf(everyMs),
    now = beat?.now ?? (() => still)
  return useSyncExternalStore(beat?.hear ?? silent, now, now)
}
/** As often as the seconds of a timer change. */
export const SECONDS_MS = 1_000
