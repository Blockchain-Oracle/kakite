// A timer from the first minute belongs to this device. It has Kakite's usual clock, pause and ring, and needs no account.
import type { Of } from '@kakite/core/kept/kept'
import { newStore } from '@kakite/core/store'
import type { Body } from '@kakite/core/things'
import { newTimer } from '@kakite/core/timers'
import type { Engine } from './engine.ts'

const ITS = 'practice-'
export function newPracticeTimers(engine: Engine) {
  const all = newStore<readonly Of<'timer'>[]>([])
  engine.me.whenLeft(() => all.set([]))
  return {
    all,
    start(ms: number, name: string) {
      const made = newTimer(ms, name),
        id = ITS + made.id
      all.set([...all.now(), { ...made, id, kind: 'timer', body: made.body as Body<'timer'>, waiting: false }])
      return () => all.set(all.now().filter((one) => one.id !== id))
    },
    /** Without a `body` it's gone. Says if it was one of these. */
    change(id: string, body?: Body<'timer'>) {
      if (!id.startsWith(ITS)) return false
      all.set(all.now().flatMap((one) => (one.id !== id ? [one] : body ? [{ ...one, body }] : [])))
      return true
    },
  }
}
