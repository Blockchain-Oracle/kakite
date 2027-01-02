// One of a few answers to what somebody wrote. In a file without anything else, because a letter, a card and the writer all need it.
import { z } from 'zod'

/** Nobody holds more than three against each other. */
export const MOST_ANSWERS = 3
/** An answer's name, to pick it by. */
export const MOST_SAYS = 60
/** About four pages. */
const MOST_WORDS = 12_000

export const AnAnswer = z.strictObject({
  /** Its name, in a few words of English. */
  says: z.string().trim().min(1).max(MOST_SAYS),
  /** All of it, as it goes out. */
  words: z.string().trim().min(1).max(MOST_WORDS),
  /** The same in English, when it goes out in another language. */
  english: z.string().trim().min(1).max(MOST_WORDS).exactOptional(),
})
export type AnAnswer = z.infer<typeof AnAnswer>
