// How a card gets out: one entry for each kind of way, such as a connected app. A piece that can send something adds its own here, and nothing else about cards changes.
import type { Reader } from '@kakite/core/cards/card'
import type { Sort } from '@kakite/core/apps/app'
import { isStillAs, oneOf, type As } from './apps/connected.ts'
import { runIn } from './apps/asking-them.ts'
import type { Ran } from './apps/composio.ts'
import { changedThere, keepDraft, type Changed, type Draft } from './drafts.ts'
import { linkIn } from './apps/what-came-back.ts'
import { wentTo } from './inbox/went-to.ts'

/** Exactly what was on the card when they said yes. `id` is new for each time it's let out, so an app that takes a name for a request can tell two of them apart. */
export type Leaving = {
  automatic?: boolean
  id: string
  owner: string
  to: Reader[]
  about: string | null
  words: string
  account: string | null
  place: Record<string, unknown>
  print: string
  draft: Draft | null
}
/** `thread`: the conversation it's in now, when a rule can look there for an answer. */
type Found = { link?: string; thread?: string }

export type WayOut = {
  /** Asked once for each yes, and never again after it. Throws SaidNo only when it's certain that nothing left. */
  go: (card: Leaving) => Promise<Found>
  /** Looks in the app if it's there. Nothing found proves nothing: it can still be on its way. */
  look?: (card: Leaving) => Promise<Found | undefined>
  /** The same letter in the app's own drafts, while it waits. `keep` brings it there or takes it away, and asks `begins` right before it puts one there. `changed` says why it shouldn't go out like this, or that they've sent it from there themselves. It throws when it can't look. */
  drafts?: {
    keep: (card: Leaving, isWanted: boolean, begins: () => Promise<boolean>) => Promise<Draft | null>
    changed: (card: Leaving) => Promise<Changed | undefined>
  }
}

/** The app didn't take it, and said why in words a person can read. Nothing left. */
export class SaidNo extends Error {}
/** It looked at it and doesn't want it. Everything else that stops it is over after a while, or after they did something. */
export class Refused extends SaidNo {}

export type Ways = Record<string, WayOut>
export const WAYS_OUT: Ways = {
  /** Any connected app. The words come from the card, so what they changed there is what goes out. */
  app: {
    drafts: { keep: keepDraft, changed: changedThere },
    async go({ owner, words, place, automatic }) {
      const {
        action,
        args,
        at,
        as,
        words: wordsIn,
        kind,
      } = place as {
        action: string
        args: Record<string, unknown>
        at?: string
        as?: As
        words?: string
        /** What they decide about it under. */ kind?: Sort
      }
      // It goes out with exactly the account that was on the card, or not at all.
      const app = at ? await oneOf(owner, at) : undefined
      if (!app) throw new SaidNo('That app isn’t connected any more.')
      // Said after the card was ready, or while it counted down. It's looked at here, so there's no way round it.
      if (app.may[kind ?? 'others'] === 'never')
        throw new SaidNo(`You’ve told me never to do this in ${app.name}. You can change that under Apps.`)
      if (automatic && app.may[kind ?? 'others'] !== 'always')
        throw new SaidNo('You changed what I may do. Check this once more and press it to go ahead.')
      if (as && app.works && !isStillAs(app, as))
        throw new SaidNo(
          `You’ve signed in to ${app.name} again since${app.as.who ? `, as ${app.as.who}` : ''}. Ask me once more, so it goes out from the right one.`,
        )
      const ran: Ran = app.works
        ? await runIn(owner, app, action, wordsIn ? { ...args, [wordsIn]: words } : args)
        : { worked: false, why: '', certain: true, broken: true }
      if (ran.worked) {
        const link = linkIn(ran.data),
          thread = await wentTo(owner, app, ran.data)
        return { ...(link && { link }), ...(thread && { thread }) }
      }
      if (ran.broken) throw new SaidNo(`${app.name} signed you out. Sign in again under Apps, then press it once more.`)
      if (ran.certain) throw new (ran.later ? SaidNo : Refused)(ran.why)
      throw new Error('nobody knows')
    },
  },
}
