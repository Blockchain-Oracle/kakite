// What's set in the first minute: a timer, an alarm, a reminder. It belongs to this device, runs and rings like any other, and needs no account.
import { asMine, type Mine } from '@kakite/core/kept/kept'
import { newStore } from '@kakite/core/store'
import type { Change } from '@kakite/core/kept/thing'
import type { Engine } from './engine.ts'

export function newPractice(engine: Engine) {
  const all = newStore<readonly Mine[]>([])
  engine.me.whenLeft(() => all.set([]))
  return {
    all,
    has: (id: string) => all.now().some((one) => one.id === id),
    save(change: Change) {
      const others = all.now().filter(({ id }) => id !== change.id)
      all.set(change.gone ? others : [...others, { ...asMine(change), waiting: false }])
    },
  }
}
