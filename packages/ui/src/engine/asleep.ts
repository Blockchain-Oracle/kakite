// The one place that knows the computer was locked or slept. The Mac says it. In a browser both clocks are looked at, and it's noticed the moment it wakes up.
import { SLEPT, sleptFrom, type Beat, type Stopped } from '@kakite/core/now/asleep'
import { newStore } from '@kakite/core/store'
import type { Engine } from './engine.ts'

type Away = Stopped & { why: 'locked' | 'slept' }
const beatNow = (): Beat => ({ wall: Date.now(), page: performance.now() })

export function newAsleep(engine: Engine) {
  /** The last time it went away. */
  const last = newStore<Away | undefined>(undefined)
  engine.whileOn(() => {
    let was = beatNow(),
      isAwake = engine.first.facts.now().awake
    const stops = engine.first.facts.hear(() => {
      const { awake, locked } = engine.first.facts.now()
      if (isAwake && !awake) last.set({ why: locked ? 'locked' : 'slept', at: Date.now() })
      isAwake = awake
    })
    // A Mac that fell asleep at once may not have got to say so.
    const beat = setInterval(() => {
      const now = beatNow(),
        from = sleptFrom(was, now, engine.room.heardAt())
      was = now
      if (from !== undefined && isAwake) last.set({ why: 'slept', at: from })
    }, SLEPT.looksEveryMs)
    return () => {
      stops()
      clearInterval(beat)
    }
  })
  return { last }
}
