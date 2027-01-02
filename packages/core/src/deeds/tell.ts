// "Tell Maya the wifi password is sunflower." A password in a letter of theirs is theirs to send (rule 28), and then it's best when nobody reads it on the way: their own words go onto a card, letter for letter. Anything else they want told goes to somebody who can put it into a sentence.
import { z } from 'zod'
import { Writes } from '../kept/writes.ts'
import type { Deed } from './deed.ts'

export const TELL = {
  tell: {
    by: 'apps',
    byRule: true,
    says: 'Write to them',
    tells: 'Write a password or a code to one person they know, exactly as they said it.',
    takes: z.strictObject({ /** Our own id for that person. */ who: z.uuid(), words: Writes.shape.words }),
    said: [
      {
        words: [
          '(tell|text|message|email|write|let) {who:who} [know] [that] {words:secret}',
          '(send|write) {who:who} a (message|text|email) [that] {words:secret}',
          '(send|write) a (message|text|email) to {who:who} [that] {words:secret}',
        ],
      },
    ],
  },
} as const satisfies Record<string, Deed>

/** What's over it, when it's an email: "The wifi password". The password itself never stands up there, where anybody can see it beside them. */
export const aboutSecret = (words: string) => (/^(.{3,60}?)\s*(?:\bis\b|[:=])/i.exec(words)?.[1] ?? 'For you').trim()
