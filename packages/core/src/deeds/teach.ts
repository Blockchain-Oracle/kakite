// "When I sign good morning, open my calendar and Slack." A name of their own for something Kakite can do. From then on they sign the name.
import { z } from 'zod'
import { beginsOrder } from '../sentence/an-order.ts'
import { MOST_NAME, newThing } from '../kept/thing.ts'
import { MOST_HOW } from '../ways.ts'
import type { Deed } from './deed.ts'

/** "When I sign the contract" and "when I sign in" are no names, and "when I sign my letters" may be one. Somebody has to read those. */
const NO_NAME =
    /^(?:the|a|an|my|your|his|her|our|their|this|that|these|those|it|in|up|off|out|on|for|to|with|something|anything|nothing)\b/i,
  QUOTES = /["“”]/g
const WHEN = '[from now on(,|)] (when|whenever|if|every time) i (sign|say|type)'

export const TEACH = {
  teach: {
    by: 'kept',
    byRule: true,
    says: 'Learn “{name}”',
    tells: 'Learn a name of their own for something Kakite can do.',
    takes: z.strictObject({
      name: z
        .string()
        .trim()
        .min(2)
        .max(MOST_NAME)
        .refine((name) => !NO_NAME.test(name)),
      does: z.string().trim().min(1).max(MOST_HOW).refine(beginsOrder),
    }),
    said: [{ words: [`${WHEN} {name:words}, {does:text}`, `${WHEN} {name:words} {does:order}`], noVerb: true }],
    makes: ({ name, does }: { name: string; does: string }) => newThing('trick', does, { name: asName(name) }),
  },
} as const satisfies Record<string, Deed>

/** "good morning" is “Good morning” wherever it stands. */
export function asName(said: string) {
  const name = said.replaceAll(QUOTES, '').trim()
  return name.charAt(0).toUpperCase() + name.slice(1)
}
