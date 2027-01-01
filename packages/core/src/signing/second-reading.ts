// The same signing, read twice. Where the two differ in one single word, you can be asked which one you signed. Nothing here guesses a word: both were read.
import { compareReadings } from './same-words.ts'

export type Either = { was: string; other: string }

/** Which two words it could be. Nothing when they agree, or differ in more than one: then nobody can pick between two. `words`: what stands there now. */
export function eitherOf(first: string, second: string, words: string): Either | undefined {
  const { onlyInFirst, onlyInSecond } = compareReadings(first, second),
    [was, ...more] = onlyInFirst,
    [other, ...others] = onlyInSecond
  if (!was || !other || more.length || others.length) return undefined
  return words.split(was).length === 2 ? { was, other } : undefined
}
