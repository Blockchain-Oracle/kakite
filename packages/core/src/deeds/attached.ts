// "What did Tola attach?" It finds the newest email from them that has something with it, and shows that, with its first page. Only words that can mean nothing but an email are here: a file from somebody can lie in a chat or a folder just as well, and then somebody has to look.
import { z } from 'zod'
import { PAPER_KINDS } from '../inbox/papers.ts'
import type { Deed, Said } from './deed.ts'

const SHOW = '(show me|open|get me|get|find me|find|let me see|i want to see|can i see|see)',
  /** "To the last email" */ TO =
    '[(to|in|with) (the|that|this|their|his|her) [(last|latest|newest|new)] (email|mail)]',
  EMAIL = '(in|from) (the|that|his|her|their) [(last|latest|newest|new)] (email|mail) (from|by)',
  /** In every kind the same, with another word for it. */
  asks = (what: string) => [
    `(what|which) ${what} [(did|has|have)] {from:words} (attach|attached) ${TO}`,
    `(did|has) {from:words} (attach|attached) (any|a|an|some) ${what} ${TO}`,
    `${SHOW} [all] [(of|the|that|those)] [the] ${what} [that] {from:words} [has] attached ${TO}`,
    `${SHOW} [all] [(of|the|that|those)] [the] ${what} ${EMAIL} {from:words}`,
  ],
  FILES = '(file|files|paper|papers|document|documents|thing|things|attachment|attachments)',
  PDFS = '[attached] (pdf|pdfs|pdf file|pdf files|pdf attachment)',
  PICTURES = '[attached] (photo|photos|picture|pictures|image|images|pic|pics)',
  /** Nobody said where, so it's wherever their emails come. In a chat this could be a question to somebody. */
  EVERY = { fills: { 'in:mail': 'my email' }, noVerb: true } as const

export const ATTACHED = {
  attached: {
    by: 'apps',
    byRule: true,
    says: 'Show what’s attached',
    tells: 'Show them what somebody attached to their newest email: its first page, and what it says in a sentence.',
    takes: z.strictObject({
      /** As they said it. Whoever it is, is looked up in their own list first. */
      from: z
        .string()
        .trim()
        .min(1)
        .max(80)
        .refine(
          (one) =>
            !/^(?:he|she|they|him|her|them|it|i|me|you|we|us|who|(?:any|some|every)(?:body|one))$| and /i.test(one),
        ),
      kind: z.enum(PAPER_KINDS),
      /** Their mailboxes. Or the app they'd have to connect first. */
      in: z.union([z.array(z.uuid()).min(1), z.literal('gmail')]),
    }),
    said: [
      {
        words: [
          ...asks(FILES),
          `what [(did|has|have)] {from:words} (attach|attached) ${TO}`,
          `(did|has) {from:words} (attach|attached) (anything|something) ${TO}`,
          `${SHOW} what {from:words} [has] attached ${TO}`,
          `${SHOW} [all] [(of|the|that|those)] [the] (attachment|attachments) (from|by) {from:words}`,
          `(whats|what is|what was) attached (to|in) (the|that) [(last|latest|newest|new)] (email|mail) (from|by) {from:words}`,
          `(whats|what is) in the (attachment|attachments) (from|by) {from:words}`,
        ],
        with: { kind: 'any' },
        ...EVERY,
      },
      {
        words: [...asks(PDFS), `${SHOW} [the] pdf attachment (from|by) {from:words}`],
        with: { kind: 'pdf' },
        ...EVERY,
      },
      { words: asks(PICTURES), with: { kind: 'picture' }, ...EVERY },
    ] satisfies Said[],
  },
} as const satisfies Record<string, Deed>
