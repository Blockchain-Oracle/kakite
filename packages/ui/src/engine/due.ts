// A timer that rang, or a reminder they put aside: pressed where it lies, its card comes back.
import type { Id } from '@kakite/core/now/now'
import { newStore } from '@kakite/core/store'
import type { Engine } from './engine.ts'

export function newDue(engine: Engine) {
  const opened = newStore<Id | undefined>(undefined),
    /** They've just set it, and that's being said. Until then it doesn't stand anywhere else. */ isNew = newStore<
      Id | undefined
    >(undefined)
  let its: { done: () => void } | undefined
  function shut() {
    its?.done()
    its = undefined
    opened.set(undefined)
  }
  return {
    opened,
    isNew,
    open(id: Id) {
      shut()
      its = engine.first.want({ id: `open:${id}`, needs: 'card', window: 'engine', why: 'pressed' })
      opened.set(id)
    },
    shut,
  }
}
