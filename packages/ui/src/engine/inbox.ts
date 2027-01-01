// What people wrote to them, for “Check my Gmail.”
import type { Asks, Inbox, Thread, ToInbox } from '@kakite/core/inbox/thread'
import { doneWith, isDone, overWith } from '@kakite/core/inbox/done'
import { cannotLookIn } from '@kakite/core/inbox/says'
import { FITS } from '@kakite/core/inbox/who-waits'
import { lastOf } from '@kakite/core/inbox/who-wrote'
import { asChange } from '@kakite/core/kept/kept'
import { nextOf } from '@kakite/core/kept/thing'
import { ask } from './ask.ts'
import type { Engine } from './engine.ts'
import { newLooks, WITHIN_MS, type Looks } from './looks.ts'

export type InboxLooks = Looks<Thread> & {
  /** What they wanted to know. */ asks: Asks
  /** People write to each other there too, and nobody can look in it. */ cannot: readonly string[]
  /** They opened it here, so it isn't new there any more. */ wasRead: (thread: Thread) => void
  /** They've dealt with it some other way, so that person doesn't wait any more. It gives back what takes that back. */ done: (
    thread: Thread,
  ) => () => void
}

export function newInbox(engine: Engine) {
  const { lookIn, whoAsks } = newLooks<Thread>(engine),
    asks = async (body: ToInbox) =>
      ask<Inbox>('/api/apps/inbox', { method: 'POST', as: await whoAsks(), body, within: WITHIN_MS })
  return {
    look(what: Asks, where: readonly string[]): InboxLooks {
      // What's new is new, also when somebody has dealt with it.
      const kept = what === 'new' ? Promise.resolve([]) : engine.things.now().catch(() => [])
      return {
        ...lookIn(
          where,
          async (at) => {
            const [{ threads, partial }, marks] = await Promise.all([asks({ do: 'look', at, asks: what }), kept])
            return { found: threads.filter((thread) => !isDone(thread, marks)), partial }
          },
          (all) => FITS[what](all, Date.now()),
        ),
        asks: what,
        cannot: cannotLookIn(engine.say.here()),
        wasRead: (thread) =>
          void asks({ do: 'read', at: thread.at, thread: thread.id, last: lastOf(thread).id }).catch(() => {}),
        done(thread) {
          const mark = doneWith(thread),
            // Without internet it's only on this device, and that's enough.
            save = (change: typeof mark) => void engine.things.save(change).catch(() => {})
          void kept.then((marks) => {
            for (const one of overWith(thread, marks, Date.now())) save(nextOf(asChange(one), { gone: true }))
          })
          save(mark)
          return () => save(nextOf(mark, { gone: true }))
        },
      }
    },
  }
}
