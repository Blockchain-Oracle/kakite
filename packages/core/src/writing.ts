// Turning what you signed into the English you meant: what's asked for, what comes back, and the numbers for it.
import { z } from 'zod'
import { Tidy } from './ways.ts'

/** About four pages. Nobody signs that at once, but somebody can paste it. */
export const MOST_TO_WRITE = 12_000
/** For all of it, a second try too. It usually takes a second and a half, and the words are kept by then. */
export const WRITTEN_WITHIN_MS = 40_000

/** Without `tidy` it's as much as this person likes. */
export const ToWrite = z.strictObject({ words: z.string().trim().min(1).max(MOST_TO_WRITE), tidy: Tidy.optional() })
export type ToWrite = z.infer<typeof ToWrite>

export type Written = {
  /** `words`: what they said, tidied. `write`: they asked for something to be written, and here it is. `last`: they want the last thing they made put in once more. `more`: they want something else than writing. */
  is: 'words' | 'write' | 'last' | 'more'
  words: string
  /** Parts of it to look at once more. */
  look: string[]
  /** Days and numbers they gave, that aren't in what it wrote. */
  left: string[]
}
