// "Put all the adverts away." It only looks for them and shows them. Putting them away is a button of its own, because nobody knows before how many it will be.
import { z } from 'zod'
import { OfHeap } from '../inbox/heap.ts'
import type { Deed } from './deed.ts'

const ADVERTS =
    '[all] [of] [(the|my|these|those)] [(old|unread|new)] (adverts|ads|advertisements|advertising|promotions|promos|(advertising|promotional|promotion|promo|marketing|shop|shopping|sales) (emails|email|mails|mail|messages|stuff)|(emails|mails|mail) from [(the|all the)] shops)',
  /** "Everything from Fern". */ FROM =
    '(everything|all [(the|my)] (emails|mails|mail|messages)|every email|(the|my) (emails|mails|mail)|emails|mails) [(thats|that is|that came)] (from|by) {from:words}',
  IN = '[(in|from|out of) {in:mail}]',
  ALWAYS = { 'in:mail': 'my email' },
  away = (what: string) => [
    `(put|move|clear|tidy|get|take) ${what} away ${IN}`,
    `(put|clear|tidy|take|file) away ${what} ${IN}`,
    `archive ${what} ${IN}`,
    `(get rid of|clear out|clean out|clean up|sweep away|hide) ${what} ${IN}`,
    `(get|take|move|put|clear) ${what} out of (my|the) (inbox|mailbox)`,
  ]

export const PUT_AWAY = {
  put_away: {
    by: 'apps',
    byRule: true,
    says: 'Put the adverts away',
    tells: 'Show them how many adverts lie in their mailbox, or how much there is from one sender, and put those away.',
    takes: z.strictObject({
      ...OfHeap.shape,
      /** Their mailboxes. Or the app they'd have to connect first. */
      in: z.union([z.array(z.uuid()).min(1), z.literal('gmail')]),
    }),
    said: [
      { words: [...away(ADVERTS), `(clear|clean|empty) (my|the) (inbox|mailbox|email) of ${ADVERTS}`], fills: ALWAYS },
      // In a chat this could be said to somebody, so with a text box in front it's written there.
      { words: away(FROM), fills: ALWAYS, noVerb: true },
    ],
  },
} as const satisfies Record<string, Deed>
