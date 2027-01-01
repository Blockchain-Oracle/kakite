// "Every morning at eight, show me what's on." Something Kakite does for them again and again. It's kept like a timer, and our server begins it each time.
import { z } from 'zod'
import { Every } from '../kept/every.ts'
import { newThing, withoutEnd } from '../kept/thing.ts'
import { MOST_HOW } from '../ways.ts'
import type { At, Deed } from './deed.ts'
import { comes } from './time.ts'

/** What Kakite can be told to do. "I feel tired every morning" and "See you every Monday" are no orders. */
const AN_ORDER =
    /^(?:please |just )?(?:show|tell|give|send|read|sign|bring|get) (?:me|us|it|them|him|her|my|the|a|an|all|every|\p{Lu})|^(?:please |just )?(?:check|look|find|search|open|close|write|make|add|put|text|email|message|ask|let me know|sum up|summari[sz]e|list|play|turn|start|draw|create|save|copy|sort|clean|see (?:if|what|who|whether))\b/iu,
  /** These ask about them or about the world, and are answered once. */
  ASKS_WHY = /^(?:please |just )?(?:tell|show) me (?:why|how to|about|if i|what (?:you|people|they|i))\b/i,
  /** "What's on today?" is one only with the time in front of it. "What do people eat every morning?" isn't. */
  A_QUESTION = /^(?:what|who|where|when|how|is|are|do|did|has|have|will)(?:[’']?s)?\b/i
const isOrder = (what: string) => AN_ORDER.test(what) && !ASKS_WHY.test(what)

export const AGAIN = {
  routine: {
    by: 'kept',
    byRule: true,
    says: 'Do it again and again',
    tells: 'Do something for them at the same hour again and again.',
    takes: z
      .strictObject({
        what: z.string().trim().min(1).max(MOST_HOW),
        at: Every,
        /** The time was said first. */ leads: z.literal(true).optional(),
      })
      .refine(({ what, leads }) => isOrder(what) || (leads && A_QUESTION.test(what))),
    said: [
      { words: ['{at:every} {what:text}'], with: { leads: true }, noVerb: true },
      { words: ['{what:text} {at:every}'], noVerb: true },
    ],
    makes: ({ what, at }: { what: string; at: Every }, here: At) =>
      newThing('routine', withoutEnd(what), { ...comes(at, here), every: at }),
  },
} as const satisfies Record<string, Deed>

const ONLY_ASKS =
  /^(?:please |just )?(?:(?:show|tell|give|send|bring|get|read|sign) (?:it to )?(?:me|us) |let me know |check |look at |find out )(?:the |my )?/i
/** What it's called: "Show me what's on" is "What's on". */
export function routineName(words: string) {
  const its = words.replace(ONLY_ASKS, '') || words
  return its.charAt(0).toUpperCase() + its.slice(1)
}
