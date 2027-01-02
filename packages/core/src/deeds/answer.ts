// "Answer Maya." and "What should I say to Maya?" It finds what she wrote to them, and it lies there, ready for their words. Only a name: whoever says "answer the landlord's second email" wants somebody to look.
import { z } from 'zod'
import { Sender } from '../inbox/sender.ts'
import { isKin } from '../memory/who.ts'
import type { Deed, Said } from './deed.ts'

/** Words that stand where a name would: "Answer yes", "Reply all". */
const NO_NAME = /^(?:yes|yeah|no|nope|ok|okay|all|back|now|later|again|please|this|that|these|those|both|phone|door)$/i,
  /** A name has none of these in it: "Maya that I'm coming", "Maya and Sam", "at the interview". */
  MORE =
    /(?:^|\s)(?:that|with|and|or|in|at|on|to|for|from|about|by|because|if|when|i|i[’']?m|i[’']?ll|we|she|he|they)(?:\s|$)|(?:mail|message|letter)$/i,
  isName = (one: string) => !NO_NAME.test(one) && !MORE.test(one) && (isKin(one) || Sender.safeParse(one).success),
  ANSWER_TO =
    '[(i want to|i need to|i have to|let me|can i|id like to)] (answer|reply to|respond to|write back to|get back to)',
  LETTER = '(email|mail|message|letter)',
  /** Nobody said where, so it's wherever somebody can wait for them. */
  EVERY = { fills: { 'in:waits': 'me' }, noVerb: true } as const

export const ANSWER = {
  answer: {
    by: 'apps',
    byRule: true,
    says: 'Answer {to}',
    tells: 'Show them what somebody wrote to them, so they can answer it.',
    takes: z.strictObject({
      /** As they said it. Whoever it is, is looked up in their own list first. */
      to: z.string().trim().min(1).max(80).refine(isName),
      /** They want to know what they could say. */ offers: z.boolean(),
      in: z.array(z.uuid()).min(1),
    }),
    said: [
      {
        words: [
          `${ANSWER_TO} {to:words}`,
          `${ANSWER_TO} {to:words} [(last|new|latest)] ${LETTER}`,
          `${ANSWER_TO} the [(last|new|latest)] ${LETTER} from {to:words}`,
        ],
        with: { offers: false },
        ...EVERY,
      },
      {
        words: [
          '(what|how) (should|shall|can|could|do|would|might) i (say|answer|reply|respond|write) [back] [to] {to:words}',
          '[(can|could) you] help me [to] (answer|reply to|respond to|write back to) {to:words}',
          '(give|show|offer|suggest) me (some|a few|two|three) (answers|replies) (to|for) {to:words}',
        ],
        with: { offers: true },
        ...EVERY,
      },
    ] satisfies Said[],
  },
} as const satisfies Record<string, Deed>
