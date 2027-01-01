// A question a rule understood, asked of every app of theirs that could know: who wrote, what’s on tomorrow. All are asked at once, and what’s in one of them stands there as soon as it comes. None of it is ever written onto this device.
import { usable, type App } from '@kakite/core/apps/app'
import { asFault, Fault } from '@kakite/core/faults'
import { newStore, type Store } from '@kakite/core/store'
import type { Engine } from './engine.ts'

/** The other side sets up a session first, and then there can be three pages to look through. */
export const WITHIN_MS = 90_000

export type Place = {
  /** Our own id for that connection. */ at: string
  app: string
  name: string
  /** With two of one kind it says which. */ label: string
  /** `partly`: there's more than anybody looked through. `out`: they were signed out there. */
  is: 'looks' | 'there' | 'partly' | 'silent' | 'out'
  /** Why nothing came. */ why?: string
}
export type Now<One> = { places: readonly Place[]; found: readonly One[] }
export type Looks<One> = {
  now: Store<Now<One>>
  /** That one didn't answer, and is asked once more. */ again: (at: string) => void
}

/** Nothing of theirs was in it, so nobody has to hear that it's safe. */
const firstOf = (says: string) => says.split(/(?<=\.) /)[0]!
const labelOf = ({ name, app, called, who }: App, all: readonly App[]) => {
  const which = called ?? who
  return which && all.filter((one) => one.app === app).length > 1 ? `${name} (${which})` : name
}

export function newLooks<One extends { at: string }>(engine: Engine) {
  let last: Store<Now<One>> | undefined
  engine.me.whenLeft(() => {
    last?.set({ places: [], found: [] })
    last = undefined
  })
  return {
    /** As them. Nobody else's page gets it. */
    async whoAsks() {
      const person = await engine.me.somebody()
      if (!person) throw new Fault('who-is-this')
      return person.id
    },
    /** `where`: our ids for their apps. `asks`: what one of them says. `fits`: what of it is shown, and in which order. */
    lookIn(
      where: readonly string[],
      asks: (at: string) => Promise<{ found: readonly One[]; partial?: true | undefined }>,
      fits: (all: readonly One[]) => readonly One[],
    ): Looks<One> {
      const apps = engine.things.appsNow(),
        hereStill = engine.me.whileHere(),
        now = newStore<Now<One>>({
          places: apps
            .filter(({ id }) => where.includes(id))
            .map((one) => ({ at: one.id, app: one.app, name: one.name, label: labelOf(one, apps), is: 'looks' })),
          found: [],
        })
      last = now
      const put = (at: string, to: Omit<Partial<Place>, 'at'>, came?: readonly One[]) => {
        if (!hereStill()) return
        const { places, found } = now.now()
        now.set({
          places: places.map((one) => (one.at === at ? { ...one, ...to } : one)),
          // Looked into once more, what was there stays until it's known better.
          found: came ? fits([...found.filter((one) => one.at !== at), ...came]) : found,
        })
      }
      const goes = async ({ at, label }: Place) => {
        put(at, { is: 'looks' })
        try {
          const { found, partial } = await asks(at)
          put(at, { is: partial ? 'partly' : 'there' }, found)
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
      }
    },
  }
}
