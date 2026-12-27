// Carries what the hand finder sees to whatever draws it, ten times a second, without going through React.
import type { Sight } from './watch'

export function createSights() {
  const listeners = new Set<(sight: Sight) => void>()
  let drawn: number[][] | undefined
  return {
    /** The line both hands drew in the last turn, so it can be kept with its words. */
    drew: (lines: number[][]) => void (drawn = lines),
    lastDrawn: () => drawn,
    tell: (sight: Sight) => {
      for (const listener of listeners) listener(sight)
    },
    listen: (listener: (sight: Sight) => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

export type Sights = ReturnType<typeof createSights>
