// Your words lie there, and nobody's name is on them yet. "To Maya", "Send it to Dad", or only a name you know: then they're for that person. Nobody has to think about it.
import { bareName } from '../kept/thing.ts'
import type { Known } from './known-as.ts'

/** "To my sister on WhatsApp". Longer than this it's a sentence of its own. */
const MOST_IN_A_NAME = 5
const IT = '(?: (?:it|this|that))?'
/** Said with "send it to", whoever comes then is meant. "To" alone also begins other sentences. */
const SENDS = new RegExp(
    `^(?:(?:ok|okay|please|now|and) )*(?:(?:send|give|write|text|email|mail|forward)${IT}|(?:it|this|that)(?:['’]s| is)) (?:to|for) (.+?)(?:,? please)?$`,
    'iu',
  ),
  ONLY_TO = /^(?:to|for) (.+?)(?:,? please)?$/iu
/** Then it's a note, and that's what it is already. */
const MYSELF = new Set(['me', 'myself'])

const known = (said: string, people: readonly Known[]) => {
  const its = bareName(said)
  return people.find(({ words, body }) => [words, body.name].some((name) => name && bareName(name) === its))?.words
}

/** Who the words in front of them are for: the way they call them, or else as they said it. Nothing, when it was a sentence of its own. */
export function toWhomIn(said: string, people: readonly Known[]): string | undefined {
  const plain = said.trim().replace(/[.!?\s]+$/u, ''),
    sends = SENDS.exec(plain)?.[1],
    to = ONLY_TO.exec(plain)?.[1],
    name = sends ?? (to && /^\p{Lu}/u.test(to) ? to : undefined),
    its = known(name ?? to ?? plain, people) ?? name
  return its && its.split(/\s+/).length <= MOST_IN_A_NAME && !MYSELF.has(bareName(its)) ? its : undefined
}
