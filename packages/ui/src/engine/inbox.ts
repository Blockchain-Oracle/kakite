// What people wrote to them, for “Check my Gmail.” Every place is asked at once, and what's in it stands there as soon as it comes. None of it is ever written onto this device.
import { usable, type App } from '@kakite/core/apps/app'
import type { Asks, Inbox, Thread, ToInbox } from '@kakite/core/inbox/thread'
import { newFrom } from '@kakite/core/inbox/who-wrote'
import { asFault, Fault } from '@kakite/core/faults'
import { newStore, type Store } from '@kakite/core/store'
import { ask } from './ask.ts'
import type { Engine } from './engine.ts'

/** The other side sets up a session first, and then there can be three pages to look through. */
const WITHIN_MS = 90_000

export type Place = {
  /** Our own id for that connection. */ at: string
  app: string
  name: string
  /** With two of one kind it says which. */ label: string
  /** `partly`: there's more than anybody looked through. `out`: they were signed out there. */
  is: 'looks' | 'there' | 'partly' | 'silent' | 'out'
  /** Why nothing came. */ why?: string
}
export type InboxNow = { places: readonly Place[]; threads: readonly Thread[] }
export type Looks = {
  now: Store<InboxNow>
  /** That one didn't answer, and is asked once more. */ again: (at: string) => void
  /** They opened it here, so it isn't new there any more. */ wasRead: (thread: Thread) => void
}

/** Nothing of theirs was in it, so nobody has to hear that it's safe. */
const firstOf = (says: string) => says.split(/(?<=\.) /)[0]!
const labelOf = ({ name, app, called, who }: App, all: readonly App[]) => {
  const which = called ?? who
  return which && all.filter((one) => one.app === app).length > 1 ? `${name} (${which})` : name
}

export function newInbox(engine: Engine) {
  let last: Store<InboxNow> | undefined
  engine.me.whenLeft(() => {
    last?.set({ places: [], threads: [] })
    last = undefined
  })
  const asks = async (body: ToInbox) => {
    const person = await engine.me.somebody()
    if (!person) throw new Fault('who-is-this')
    return ask<Inbox>('/api/apps/inbox', { method: 'POST', as: person.id, body, within: WITHIN_MS })
  }
  return {
    look(what: Asks, where: readonly string[]): Looks {
      const all = engine.things.appsNow(),
        hereStill = engine.me.whileHere(),
        now = newStore<InboxNow>({
          places: all
            .filter(({ id }) => where.includes(id))
            .map((one) => ({ at: one.id, app: one.app, name: one.name, label: labelOf(one, all), is: 'looks' })),
          threads: [],
        })
      last = now
      const put = (at: string, to: Omit<Partial<Place>, 'at'>, came: readonly Thread[] = []) => {
        if (!hereStill()) return
        const { places, threads } = now.now()
        now.set({
          places: places.map((one) => (one.at === at ? { ...one, ...to } : one)),
          threads: newFrom([...threads.filter((one) => one.at !== at), ...came]),
        })
      }
      const goes = async ({ at, label }: Place) => {
        put(at, { is: 'looks' })
        try {
          const { threads, partial } = await asks({ do: 'look', at, asks: what })
          put(at, { is: partial ? 'partly' : 'there' }, threads)
        } catch (error) {
          const { code, says } = asFault(error)
          // It may be that they have to sign in there again. Their list of apps knows that.
          await engine.things.lookAgain()
          const one = engine.things.appsNow().find(({ id }) => id === at)
          put(
            at,
            one && usable(one)
              ? { is: 'silent', why: code === 'apps-down' ? `${label} doesn’t answer.` : firstOf(says) }
              : { is: 'out' },
          )
        }
      }
      for (const place of now.now().places) void goes(place)
      return {
        now,
        again: (at) => {
          const place = now.now().places.find((one) => one.at === at)
          if (place) void goes(place)
        },
        wasRead: ({ at, id }) => void asks({ do: 'read', at, thread: id }).catch(() => {}),
      }
    },
  }
}
