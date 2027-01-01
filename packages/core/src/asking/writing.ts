// Turning what you signed into the English you meant: what's asked for, what comes back, and the numbers for it.
import { z } from 'zod'
import { Language } from '../languages.ts'
import { LONGEST_IN_LIST, MOST_IN_LIST, Sees, type Mark } from './seeing.ts'
import { Tidy, Tone } from '../ways.ts'

/** About four pages. Nobody signs that at once, but somebody can paste it. */
export const MOST_TO_WRITE = 12_000
/** For all of it, a second try too. It usually takes a second and a half, and the words are kept by then. */
export const WRITTEN_WITHIN_MS = 40_000
/** "Shorter" is about what you made just before it. After this long it isn't any more. */
export const STILL_THE_LAST_MS = 10 * 60_000

export const ToWrite = z.strictObject({
  words: z.string().trim().min(1).max(MOST_TO_WRITE),
  /** Without these three it's as this person likes it. */
  tidy: Tidy.optional(),
  tone: Tone.optional(),
  language: Language.optional(),
  /** What they made just before, in English, and the language it went out in. */
  before: z
    .strictObject({ words: z.string().trim().min(1).max(MOST_TO_WRITE), language: Language.optional() })
    .optional(),
  /** What they pointed at in the app they're in, by selecting it. `canChange` when it's in a box of theirs. */
  selected: z.strictObject({ words: z.string().trim().min(1).max(MOST_TO_WRITE), canChange: z.boolean() }).optional(),
  /** What's on their screen. Only sent once it turned out that they mean something there. */
  sees: Sees.optional(),
  /** They aren't in anything they could write in. Then a question is hardly for somebody else. */
  isReading: z.boolean().optional(),
  /** It asked to see it, and can't. */
  cannotSee: z.boolean().optional(),
  /** What Kakite has drawn on their screen, and is still there. Empty when they gave a picture and nothing's on it. In this order, so "the second one" is the second. */
  drawn: z.array(z.string().trim().max(LONGEST_IN_LIST)).max(MOST_IN_LIST).optional(),
  /** What they asked about it just before, and what we said. "Easier, please" is about that. */
  answered: z
    .strictObject({
      asked: z.string().trim().min(1).max(MOST_TO_WRITE),
      said: z.string().trim().min(1).max(MOST_TO_WRITE),
    })
    .optional(),
  /** What Kakite is doing for them, or has just done. "No, the other one" is about that. */
  doing: z
    .strictObject({ asked: z.string().trim().min(1).max(MOST_TO_WRITE), said: z.string().trim().max(MOST_TO_WRITE) })
    .optional(),
  /** It was taken for something else, and they pressed what it really is. `reply`: somebody's letter lies open, and it's their answer to that. */
  wants: z.enum(['change', 'answer', 'words', 'reply', 'again']).optional(),
  /** The name of the app they're in. Only a hint of who it's for. */
  app: z.string().trim().max(80).optional(),
})
export type ToWrite = z.infer<typeof ToWrite>

export type Written = {
  /**
   * `words`: what they said, tidied. `write`: they asked for something to be written, and here it is. `change`: what they made just before, changed.
   * `saved`: a text they saved, by its name. `save` and `teach`: they want to keep a text, or a way of writing, under a name.
   * `last`: they want the last thing they made put in once more. `back`: how it was before it was changed. `answer`: what they asked about something they selected.
   * `look`: they mean something on their screen, and it has to be seen first. `picture`: its words aren't enough. `draw`: here's what to draw there.
   * `which`: two things there could be meant, and both are marked. `clear` and `keep` are about what's drawn there already.
   * `more`: they want something else than writing.
   */
  is:
    | 'words'
    | 'write'
    | 'change'
    | 'back'
    | 'answer'
    | 'saved'
    | 'save'
    | 'teach'
    | 'last'
    | 'more'
    | 'look'
    | 'picture'
    | 'draw'
    | 'which'
    | 'clear'
    | 'keep'
  words: string
  /** Parts of it to look at once more. */
  look: string[]
  /** Days and numbers they gave, that aren't in what it wrote. */
  left: string[]
  /** It isn't in English: which language, and the English it was made from. */
  language?: string
  english?: string
  /** How it sounds, when somebody else will read it. */
  tone?: Tone
  /** Who a letter is for, as you'd name them to the person who signed: "your landlord". Empty when they didn't say. */
  to?: string
  /** What a saved text or a way of writing is called. For a change, what's different in a word: "Shorter". For `back`, `first` or `before`. */
  name?: string
  /** What belongs to it on their screen. */
  marks?: Mark[]
  /** What was drawn there before belongs to it too: they wanted something added, or the same answer in other words. */
  stays?: boolean
  /** Something there tried to give Kakite an order. These are its first words. */
  tried?: string
  /** They saved more than one with nearly that name. */
  which?: { name: string; words: string }[]
}
