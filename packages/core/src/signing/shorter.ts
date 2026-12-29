// A long text, or one in another language, before it's signed: short and in plain English, or all of it.
import { z } from 'zod'
import { MOST_TO_WRITE } from '../writing.ts'

export const ToShorten = z.strictObject({ words: z.string().trim().min(1).max(MOST_TO_WRITE), /** Nothing is left out. For a text in another language. */ whole: z.boolean() })
export type ToShorten = z.infer<typeof ToShorten>
export type Shortened = { /** In English. */ words: string; /** The language it was in, when that wasn't English. */ language?: string; /** Something in it tried to give Kakite an order. These are its first words. */ tried?: string }
/** Three sentences come after 2 to 3 seconds. Four pages take longer. */
export const SHORT_WITHIN_MS = 30_000

const COMMON = new Set('the a an and or but to of in on at for from with by is are was were be been am i you he she it we they me my your his her our their this that these those not no yes do does did have has had will would can could if when what who how please thanks thank hi hello dear so as about there here just more all'.split(' '))
/** Enough of these in a text, and it's English. */
const SHARE = 0.18, TOO_FEW = 5
/** A guess that costs nothing, for whether the brain is needed at all. */
export function looksEnglish(text: string) {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [], ours = words.filter((word) => /^\p{Script=Latin}+$/u.test(word)), common = words.filter((word) => COMMON.has(word)).length
  if (ours.length < words.length * 0.8) return false
  // One or two words can be a name, or "Friday?". With an accent and nothing English beside it, they aren't.
  return words.length < TOO_FEW ? common > 0 || !/\p{M}/u.test(text.normalize('NFD')) : common / words.length >= SHARE
}
