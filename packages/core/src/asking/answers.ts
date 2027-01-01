// A few answers to a message in front of them: what's asked for, what comes back, and the voice that can say one.
import { z } from 'zod'
import { saidWhich } from '../kept/file.ts'
import { Sees } from './seeing.ts'
import { bareName, MOST_NAME } from '../kept/thing.ts'
import { Voice } from '../ways.ts'
import { MOST_TO_WRITE } from './writing.ts'

/** Nobody holds more than three against each other. */
export const MOST_ANSWERS = 3
/** An answer's name, to pick it by. */
export const MOST_SAYS = 60
/** What was looked up for it. */
export const MOST_FOUND = 4_000

/** They gave it, or it stands in the window in front of them. */
export const ToAnswer = z
  .strictObject({
    sees: Sees.optional(),
    selected: z.string().trim().min(1).max(MOST_TO_WRITE).optional(),
    /** Which of the ones it asked about. */
    to: z.string().trim().min(1).max(MOST_NAME).optional(),
    /** Nobody asked for it, so it only speaks up when there's really something to answer. */
    byItself: z.boolean().optional(),
    /** What Kakite found in their own apps, so it needn't stay open: when they're free. */
    found: z.string().trim().min(1).max(MOST_FOUND).optional(),
    app: z.string().trim().max(80).optional(),
  })
  .refine(({ sees, selected }) => sees !== undefined || selected !== undefined)
export type ToAnswer = z.infer<typeof ToAnswer>

/** The one they mean: "the second one", or its name. */
export function whichOffered(said: string, offered: Pick<Offered, 'says'>[]): number | undefined {
  const at = saidWhich(said, offered.length),
    bare = bareName(said)
  if (at !== undefined) return at - 1
  const named = offered.flatMap(({ says }, i) => (bare && bareName(says) === bare ? [i] : []))
  return named.length === 1 ? named[0] : undefined
}

export type Offered = {
  /** Its name, in a few words of English. */ says: string
  /** All of it, as it goes out. */ words: string
  /** It isn't in English: which language, and the same in English. */ language?: string
  english?: string
}
export type Answers = {
  /** `choose`: it was written to more than one, and somebody has to say who gets the answer. */
  is: 'message' | 'nothing' | 'choose'
  /** Who wrote it, as it stands there. */
  from: string
  /** What they want, in one line. */
  wants: string
  /** Everybody who's there reads it. */
  isGroup: boolean
  /** With `choose`: who it can be to. */
  to: string[]
  offered: Offered[]
  /** How many of the person's own messages it learned from, and how many of those were to the one who wrote this. */
  learned: { all: number; same: number }
  /** Something there tried to give Kakite an order. These are its first words. */
  tried?: string
}

/** The usual ways to ask for it, so nobody has to think about those. In any other words it's for the writer. */
const THIS = '(?: (?:this|that|it|her|him|them|(?:this|that|the) (?:message|email|one)))?'
const ASKS = new RegExp(
  `^(?:(?:ok|okay|please|so|hey|kakite) )*(?:(?:what|how) (?:should|shall|can|could|do|would|might) (?:i|you) (?:say|answer|reply|respond|write)(?: back)?(?: to)?${THIS}|(?:(?:can|could) you )?help me (?:to )?(?:answer|reply|respond)(?: to)?${THIS}|(?:give|show|offer|suggest)(?: me)?(?: (?:some|a few|two|three|the|other|the other))* (?:answers|replies))(?: please)?$`,
)
/** What the button says, and what pressing it is the same as. */
export const WHAT_TO_SAY = 'What should I say?'
export const asksForAnswers = (words: string) => ASKS.test(bareName(words))

/* ---------- somebody hears it ---------- */

/** What the voice can say in one go, and the one language it speaks. */
export const MOST_TO_SAY = 4_096
export const ToSay = z.strictObject({ words: z.string().trim().min(1).max(MOST_TO_SAY), voice: Voice })
export type ToSay = z.infer<typeof ToSay>
/** For a whole page. A short one takes about a second and a half. */
export const SAID_WITHIN_MS = 40_000

const AS_A_VOICE =
  /^(?:(?:ok|okay|please|now) )*(?:(?:send|say|make|give|do)(?: (?:it|this|that))? )?(?:(?:as|in|with|like) )?(?:a |an |my )?(?:voice(?: ?(?:note|message|mail))?|audio(?: message)?)(?: please)?$/
export const asksForVoice = (words: string) => AS_A_VOICE.test(bareName(words))

/** A 🎉 would be said aloud, and so would the little marks a letter is laid out with. What's left is what somebody would read out. */
export const toSay = (words: string) =>
  words
    .replaceAll(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200d|\ufe0f|\u20e3/gu, ' ')
    .replaceAll(/^[^\S\n]*(?:[-•*]|#{1,6})[^\S\n]+/gm, '')
    .replaceAll(/\*\*|__/g, '')
    .replaceAll(/[^\S\n]+/g, ' ')
    .replaceAll(/ +(?=[,.!?;:\n]|$)/g, '')
    .trim()
