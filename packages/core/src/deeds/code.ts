// "What's the code Google sent me?" It's for their own eyes (rule 28), so nothing looks for it: it only says so, and opens where it came. Only sentences that can mean nothing but a code to sign in are here. "Show me the code" can be a programmer's, and "the confirmation code" the one of a hotel.
import { z } from 'zod'
import type { Deed, Said } from './deed.ts'

const SIX =
    '[(new|latest|last|next)] [((4|5|6|7|8|four|five|six|seven|eight) digit|4-digit|5-digit|6-digit|7-digit|8-digit|six-digit|four-digit)]',
  /** Nothing else is called like this. */
  SURE = `${SIX} ((sign in|signin|sign-in|login|log in|log-in|verification|one time|one-time|otp|2fa|two factor|two-factor|authentication|authenticator) (code|codes|pin|passcode)|one time password|one-time password|otp|one time passcode|one-time passcode)`,
  /** With where it came, these are one too. */
  CODE = `${SIX} [(security|access|activation|recovery)] (code|codes|passcode)`,
  ASKS = '(whats|what is|what was|wheres|where is|is there|do i have)',
  SHOWS =
    '(tell me|show me|read me|sign me|give me|get me|find me|send me|read|sign|get|find|copy|open|check|look up|look for|check for|i need|i want|enter|type|type in|put in|paste|paste in|fill in)',
  THE = '[(the|my|that|this|a|any)]',
  MAILED = '[(just|has|have)] (sent|emailed|mailed)',
  TEXTED = '[(just|has|have)] texted',
  /** They send nothing else with a code in it. A code from Sam can be the one of a door. */ KNOWN =
    '[(my|the)] (google|gmail|youtube|apple|icloud|microsoft|amazon|netflix|spotify|facebook|meta|instagram|whatsapp|tiktok|snapchat|linkedin|twitter|x|discord|slack|telegram|signal|github|paypal|uber|bolt|zoom|notion|openai|chatgpt|kakite|bank)'

/** Every way to ask for it, with where it came. */
const asked = (code: string, where: string) => ({
  questions: [
    `${ASKS} ${THE} ${code} ${where}`,
    `(what|which) ${code} (did i (get|receive)|came) ${where}`,
    `(did|have) i (get|got|receive|received) ${THE} ${code} ${where}`,
    `(did|has) ${THE} ${code} (come|arrive|arrived) ${where}`,
  ],
  orders: [`${SHOWS} ${THE} ${code} ${where}`],
})
const rules = (into: string, where: string): Said[] =>
  [SURE, CODE].flatMap((code) => {
    const { questions, orders } = asked(code, where)
    return [
      // With a text box in front of them it can be a question to somebody.
      { words: questions, with: { in: into }, noVerb: true as const },
      { words: orders, with: { in: into } },
    ]
  })
const ANYWHERE = asked(SURE, '[yet]')

/** `mail`: whichever of their mailboxes. */
export const CODE_IN = ['mail', 'gmail', 'outlook', 'texts'] as const
export type CodeIn = (typeof CODE_IN)[number]

export const CODE_TO_SIGN_IN = {
  code: {
    by: 'apps',
    byRule: true,
    says: 'Open where the code came',
    tells: 'A code to sign in that somebody sent them. Only they may look at it.',
    takes: z.strictObject({
      in: z.enum(CODE_IN),
      /** Whoever sent it. It changes nothing, but where it came doesn't belong in here. */
      from: z
        .string()
        .max(60)
        .refine(
          (one) =>
            !/\b(?:my|the|an?) (?:\w+ )?(?:e-?mails?|mail|inbox|gmail|outlook|texts?|messages?|sms)$|^(?:me|yet)$/i.test(
              one,
            ),
        )
        .optional(),
    }),
    said: [
      {
        words: [
          ...ANYWHERE.questions,
          `${THE} ${SURE}`,
          `${ASKS} ${THE} ${SURE} (from|for|of) {from:words}`,
          `${ASKS} ${THE} ${SURE} [that] {from:words} ${MAILED} me`,
          `(what|which) ${SURE} did {from:words} (send|email) me`,
          `(did|has) {from:words} [(just|already)] (send|sent|email|emailed) me ${THE} ${SURE} [yet]`,
          `${ASKS} the ${CODE} [that] ${KNOWN} ${MAILED} me`,
          `${ASKS} the ${CODE} from ${KNOWN}`,
          `(what|which) ${CODE} did ${KNOWN} (send|email) me`,
        ],
        with: { in: 'mail' },
        noVerb: true,
      },
      {
        words: [
          ...ANYWHERE.orders,
          `${SHOWS} ${THE} ${SURE} (from|for|of) {from:words}`,
          `${SHOWS} the ${SURE} [that] {from:words} ${MAILED} me`,
          `${SHOWS} the ${CODE} [that] ${KNOWN} ${MAILED} me`,
        ],
        with: { in: 'mail' },
      },
      {
        words: [
          `${ASKS} the ${CODE} [that] (they|${KNOWN}) ${TEXTED} me`,
          `${ASKS} ${THE} ${SURE} [that] {from:words} ${TEXTED} me`,
          `(what|which) ${CODE} did (they|${KNOWN}) text me`,
        ],
        with: { in: 'texts' },
        noVerb: true,
      },
      { words: [`${SHOWS} the ${CODE} [that] (they|${KNOWN}) ${TEXTED} me`], with: { in: 'texts' } },
      ...rules(
        'mail',
        '(in|from|on|by|via) [(my|the|an|that)] [(last|latest|newest|new)] (email|emails|mail|mails|inbox)',
      ),
      ...rules('gmail', '(in|from|on) [my] gmail'),
      ...rules('outlook', '(in|from|on) [my] outlook'),
      ...rules(
        'texts',
        '((in|from|on|by|via) [(my|the|a|that)] [(last|latest|newest|new)] (text|texts|text message|text messages|messages|sms))',
      ),
    ],
  },
} as const satisfies Record<string, Deed>
