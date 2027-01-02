// What people wrote to them, for “Check my Gmail.” Whoever asks them to come to something waits for an answer too, and that lies in their calendar.
import { isCalendar } from '@kakite/core/day/event'
import { withoutMails } from '@kakite/core/day/invite'
import type { Heap, ToHeap } from '@kakite/core/inbox/heap'
import type { ToLetters } from '@kakite/core/inbox/letters'
import type { FromWhom } from '@kakite/core/inbox/papers'
import type { Asks, Inbox, Thread, ToInbox } from '@kakite/core/inbox/thread'
import { doneWith, isDone, overWith } from '@kakite/core/inbox/done'
import { cannotLookIn } from '@kakite/core/inbox/says'
import { FITS } from '@kakite/core/inbox/who-waits'
import { lettersOf, type WithWhom } from '@kakite/core/inbox/with-whom'
import { lastOf } from '@kakite/core/inbox/who-wrote'
import { asChange } from '@kakite/core/kept/kept'
import { nextOf } from '@kakite/core/kept/thing'
import { ask } from './ask.ts'
import type { Engine } from './engine.ts'
import { newLooks, WITHIN_MS, type Looks } from './looks.ts'

export type InboxLooks = Looks<Thread> & {
  /** What they wanted to know. */ asks: Asks
  /** People write to each other there too, and nobody can look in it. */ cannot: readonly string[]
  wasRead: (thread: Thread) => void
  /** They named whoever wrote it. `otherwise`: nothing of theirs is there, so somebody who thinks looks for it. */
  to?: { offers: boolean; otherwise: () => void }
  /** They've dealt with it some other way, so that person doesn't wait any more. It gives back what takes that back. */ done: (
    thread: Thread,
  ) => () => void
}

/** What one person or one company wrote. */
export type LetterLooks = Looks<Thread> & {
  /** One for each time they ask. */ id: string
  /** What they're called, in the middle of a sentence. */ by: string
  /** They want it signed, and not only to see it. */ signs: boolean
  /** Of several it's the last one they mean. */ newest: boolean
  /** They have it in front of them, so it isn't new there any more. */ wasRead: (thread: Thread) => void
}
/** Which ones they want to see all at once: without a name it's the adverts. */
export type HeapLooks = Looks<Heap> & { from: string | undefined }

export function newInbox(engine: Engine) {
  const { lookIn, whoAsks } = newLooks<Thread>(engine),
    asks = async (body: ToInbox | ToLetters) =>
      ask<Inbox>('/api/apps/inbox', { method: 'POST', as: await whoAsks(), body, within: WITHIN_MS })
  const heaps = newLooks<Heap>(engine),
    asksHeap = async (body: ToHeap) =>
      ask<Omit<Heap, 'at'>>('/api/apps/inbox', { method: 'POST', as: await whoAsks(), body, within: WITHIN_MS })
  /** Conversations as they stand there now. Fetched each time and never kept on this device. */
  const openAll = (which: readonly { at: string; thread: string }[]): Looks<Thread> =>
    lookIn(
      [...new Set(which.map(({ at }) => at))],
      async (at) => {
        const all = await Promise.allSettled(
            which.filter((one) => one.at === at).map(({ thread }) => asks({ do: 'open', at, thread })),
          ),
          there = all.flatMap((one) => (one.status === 'fulfilled' ? [one.value] : [])),
          failed = all.find((one) => one.status === 'rejected')
        // One of them that can't be read doesn't hide the others.
        if (failed && !there.length) throw failed.reason
        return {
          found: there.flatMap(({ threads }) => threads),
          partial: failed || there.some(({ partial }) => partial) ? true : undefined,
        }
      },
      (all) => all,
    )
  /** They have it in front of them, so it isn't new there any more. */
  const wasRead = (thread: Thread) =>
    void asks({ do: 'read', at: thread.at, thread: thread.id, last: lastOf(thread).id }).catch(() => {})
  return {
    openAll,
    from: (of: FromWhom, where: readonly string[], how: Pick<LetterLooks, 'by' | 'signs' | 'newest'>): LetterLooks => ({
      ...lookIn(
        where,
        async (at) => {
          const { threads, partial } = await asks({ do: 'letters', at, of })
          return { found: threads, partial }
        },
        (all) => all.toSorted((a, b) => Date.parse(lastOf(b).at) - Date.parse(lastOf(a).at)),
      ),
      ...how,
      id: crypto.randomUUID(),
      wasRead,
    }),
    /** How many of those lie there, and from whom. */
    heap: (from: string | undefined, where: readonly string[]): HeapLooks => ({
      ...heaps.lookIn(
        where,
        async (at) => ({ found: [{ ...(await asksHeap({ do: 'heap', at, ...(from && { from }) })), at }] }),
        (all) => all,
      ),
      from,
    }),
    open: (at: string, thread: string) => openAll([{ at, thread }]),
    wasRead,
    /** `whose`: only what that one person wrote. */
    look(what: Asks, where: readonly string[], whose?: WithWhom): InboxLooks {
      // What's new is new, also when somebody has dealt with it.
      const kept = what === 'new' || whose ? Promise.resolve([]) : engine.things.now().catch(() => []),
        appOf = (at: string) => engine.things.appsNow().find(({ id }) => id === at),
        /** Whose calendar was looked through. */ calendarsOf = new Set<string>(),
        found = async (at: string): Promise<Inbox> => {
          const its = appOf(at)
          if (!its || !isCalendar(its.app)) return asks({ do: 'look', at, asks: what })
          const invites = await engine.days.invites(at)
          if (its.who && !invites.partial) calendarsOf.add(its.who)
          return invites
        }
      return {
        ...lookIn(
          where,
          async (at) => {
            const [{ threads, partial }, marks] = await Promise.all([found(at), kept])
            return { found: threads.filter((thread) => !isDone(thread, marks)), partial }
          },
          (all) => {
            const its = withoutMails(all, (at) => calendarsOf.has(appOf(at)?.who ?? ''), Date.now())
            return whose ? lettersOf(its, whose) : FITS[what](its, Date.now())
          },
        ),
        asks: what,
        cannot: cannotLookIn(engine.say.here()),
        wasRead,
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
