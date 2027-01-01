// "Tell me when the landlord writes." Our server looks out for that one person in their email and their chats, and nobody has to think about it.
import { z } from 'zod'
import { INBOXES } from '../inbox/thread.ts'
import type { Deed } from './deed.ts'

const TELLS = '(tell me|let me know|notify me|alert me|ping me|i want to know)',
  WHEN = '(when|once|if|as soon as|the moment)',
  WRITES = [
    '{who:who} [has] (writes|wrote|written|answers|answered|replies|replied|emails|emailed|responds|responded) [(to me|me|back|back to me)]',
    '{who:who} [has] (gets|got|gotten) back to me',
    '{who:who} [has] (sends|sent) [me] (something|an answer|a reply|a message|an email)',
    '[(there is|theres)] (something|an answer|a reply|a message|an email) (comes|came|from) [from] {who:who} [(comes|is there|arrives|comes in)]',
    'i (hear|get something|get an answer|get a reply|get a message|get an email) [back] from {who:who}',
  ],
  ALWAYS = { 'in:inbox': 'me' },
  /** Each with the app at the end, or without one. */ said = (words: string[]) =>
    words.map((one) => `${one} [(in|on|by|through) {only:inbox}]`)

export const LOOKOUT = {
  lookout: {
    by: 'apps',
    byRule: true,
    says: 'Tell you when somebody writes',
    tells: 'Keep an eye on whether one person they know writes to them by email or in a chat, and tell them then.',
    takes: z.strictObject({
      /** Our own id for that person. */ who: z.uuid(),
      /** Their accounts. Or the app they'd have to connect first. */
      in: z.union([z.array(z.uuid()).min(1), z.enum(INBOXES)]),
      /** They named the app, so only there. */ only: z.union([z.array(z.uuid()).min(1), z.enum(INBOXES)]).optional(),
      /** And not only the next time. */ every: z.literal(true).optional(),
      /** They don't want to be told any more. */ stop: z.literal(true).optional(),
    }),
    said: [
      { words: said(WRITES.map((one) => `${TELLS} ${WHEN} ${one}`)), fills: ALWAYS, noVerb: true },
      {
        words: [
          ...said(WRITES.map((one) => `[always] ${TELLS} (whenever|every time|each time|any time|anytime) ${one}`)),
          ...said(WRITES.map((one) => `always ${TELLS} when ${one}`)),
          ...WRITES.map((one) => `(whenever|every time|each time) ${one} ${TELLS}`),
        ],
        with: { every: true },
        fills: ALWAYS,
        noVerb: true,
      },
      {
        words: [
          '(look out|watch|keep an eye out|keep watch|wait) for [(an answer|a reply|a message|an email|something)] from {who:who}',
          '(look out|watch|keep an eye out|keep watch|wait) for {who:who} to (write|answer|reply|respond|get back to me|write back)',
        ],
        fills: ALWAYS,
        noVerb: true,
      },
      {
        words: WRITES.map(
          (one) =>
            `(dont|do not|stop|no need to) (tell|telling|notify|notifying) me (when|if|whenever|every time) ${one}`,
        ),
        with: { stop: true },
        fills: ALWAYS,
        noVerb: true,
      },
    ],
  },
} as const satisfies Record<string, Deed>
