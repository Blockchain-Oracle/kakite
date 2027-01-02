// "Sign me the letter from Harbor Garages." It finds what they wrote, and it lies there. Only with "letter" or "email" in it: what somebody wrote can stand in any chat. And only "sign me": "sign the letter" wants their name under it.
import { z } from 'zod'
import { Sender } from '../inbox/sender.ts'
import { isKin } from '../memory/who.ts'
import type { Deed, Said } from './deed.ts'

const LETTER = '(letter|email|mail)',
  NEWEST = '(last|latest|newest|new|most recent)',
  SHOW =
    '(show me|open|read me|read|get me|pull up|find me|find|let me see|let me read|i want to see|i want to read|id like to read|can i see|can i read)',
  /** Nobody said where, so it's wherever their emails come. */ EVERY = { fills: { 'in:mail': 'my email' } } as const,
  /** "Maya's email" */ A_NAME_BEFORE = /[’']s?$/,
  signs = (which: string) => [
    `sign me the ${which} (from|by) {from:words}`,
    `sign the ${which} (from|by) {from:words} to me`,
  ],
  says = (which: string) => [
    `what does the ${which} (from|by) {from:words} say`,
    `(whats|what is) in the ${which} (from|by) {from:words}`,
  ],
  shows = (which: string) => [`${SHOW} the ${which} (from|by) {from:words}`],
  /** "Sign me" can mean nothing else, so that's no words for the box they're in. */
  both = (rules: (which: string) => string[], more: { signs: boolean; noVerb?: true }): Said[] => {
    const { signs: isSigned, ...rest } = more
    return [
      { words: rules(LETTER), with: { signs: isSigned, newest: false }, ...EVERY, ...rest },
      { words: rules(`${NEWEST} ${LETTER}`), with: { signs: isSigned, newest: true }, ...EVERY, ...rest },
    ]
  }

export const THE_LETTER = {
  letter: {
    by: 'apps',
    byRule: true,
    says: 'Open the letter from {from}',
    tells: 'Show them what somebody wrote to them, and sign it to them.',
    takes: z
      .strictObject({
        /** As they said it. Whoever it is, is looked up in their own list first. */
        from: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .refine((one) => !/ (?:and|or|about|that) /i.test(one) && (isKin(one) || Sender.safeParse(one).success)),
        /** Their name stands before it: "Maya's email". Then "the last email" mustn't be somebody called Last. */
        whose: z.literal(true).optional(),
        /** Of several it's the last one they mean. */ newest: z.boolean(),
        /** They want it signed, and not only to see it. */ signs: z.boolean(),
        /** Their mailboxes. Or the app they'd have to connect first. */
        in: z.union([z.array(z.uuid()).min(1), z.literal('gmail')]),
      })
      .refine(({ from, whose }) => !whose || A_NAME_BEFORE.test(from)),
    said: [
      ...both(signs, { signs: true }),
      ...both(says, { signs: true, noVerb: true }),
      ...both(shows, { signs: false, noVerb: true }),
      ...(
        [
          [`sign me {from:words} ${LETTER}`, { signs: true }, {}],
          [`what does {from:words} ${LETTER} say`, { signs: true }, { noVerb: true }],
          [`${SHOW} {from:words} ${LETTER}`, { signs: false }, { noVerb: true }],
        ] as const
      ).flatMap(([words, more, rest]): Said[] => [
        { words: [words], with: { ...more, whose: true, newest: false }, ...EVERY, ...rest },
        {
          words: [words.replace(LETTER, `${NEWEST} ${LETTER}`)],
          with: { ...more, whose: true, newest: true },
          ...EVERY,
          ...rest,
        },
      ]),
    ] satisfies Said[],
  },
} as const satisfies Record<string, Deed>
