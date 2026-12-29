// How a card gets out: one entry for each kind of way, such as a connected app. A piece that can send something adds its own here, and nothing else about cards changes.
import type { Reader } from '@kakite/core/cards'
import { run } from './apps.ts'
import { linkIn } from './job-words.ts'

/** Exactly what was on the card when they said yes. `id` is new for each time it's let out, so an app that takes a name for a request can tell two of them apart. */
export type Leaving = { id: string; owner: string; to: Reader[]; about: string | null; words: string; account: string | null; place: Record<string, unknown> }
type Found = { link?: string }

export type WayOut = {
  /** Asked once for each yes, and never again after it. Throws SaidNo only when it's certain that nothing left. */
  go: (card: Leaving) => Promise<Found>
  /** Looks in the app if it's there. Nothing found proves nothing: it can still be on its way. */
  look?: (card: Leaving) => Promise<Found | undefined>
}

/** The app didn't take it, and said why in words a person can read. Nothing left. */
export class SaidNo extends Error {}

export type Ways = Record<string, WayOut>
export const WAYS_OUT: Ways = {
  /** Any connected app. The words come from the card, so what they changed there is what goes out. */
  app: {
    async go({ owner, words, place }) {
      const { action, args, words: at } = place as { action: string; args: Record<string, unknown>; words?: string }
      const ran = await run(owner, action, at ? { ...args, [at]: words } : args)
      if (ran.worked) { const link = linkIn(ran.data); return { ...(link && { link }) } }
      if (ran.certain) throw new SaidNo(ran.why)
      throw new Error('nobody knows')
    },
  },
}
