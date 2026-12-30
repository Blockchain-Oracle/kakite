// What was heard, held against its own drafts. The end can be worse than the middle: "14.50" stood in every draft, and "1450" at the end.
// And a number, a day or a "not" that kept changing isn't sure, also when whoever heard it says it is.
import { WAVERS } from './numbers.ts'

export type Unsure = { /** As it stands there now. */ word: string; /** What it was, too. Nothing: the whole of it wasn't clear. */ or?: string }

const tokens = (words: string) => words.split(/\s+/).filter(Boolean)
const bare = (word: string) => word.toLowerCase().replaceAll('’', "'").replaceAll(/^[^\p{L}\p{N}$€£₦]+|[^\p{L}\p{N}%]+$/gu, '')
const digits = (word: string) => word.replaceAll(/\D/g, '')
const DAYS = new Set('monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday january february march april may june july august september october november december'.split(' '))
/** "Can't" and "can", "isn't" and "is", "won't" and "will". One small sound between them, and the opposite. */
const NEGATED: Record<string, string> = { "can't": 'can', cannot: 'can', "won't": 'will' }
const isNot = (word: string) => word in NEGATED || word.endsWith("n't") || word === 'not'
const withoutNot = (word: string) => NEGATED[word] ?? word.replace(/n't$/, '')

/** The word at that place in a draft: behind the same word, and near where it stands now. One that's still in its own place is another word: "not on Tuesday, on Thursday". */
function atItsPlace(draft: string[], final: string[], at: number) {
  const before = final[at - 1]
  const all = draft.flatMap((word, i) => (Math.abs(i - at) <= WAVERS.near && (i ? bare(draft[i - 1]!) : undefined) === (before === undefined ? undefined : bare(before)) && (i === at || bare(word) !== bare(final[i] ?? '')) ? [i] : []))
  const nearest = all.toSorted((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]
  return nearest === undefined ? undefined : draft[nearest]
}

/** Two that can't both be right, and that isn't one still growing: "1" becomes "15". */
function differ(now: string, was: string) {
  const [a, b] = [digits(now), digits(was)]
  if (a && b) return !a.startsWith(b) && !b.startsWith(a)
  const [one, two] = [bare(now), bare(was)]
  if (DAYS.has(one) && DAYS.has(two)) return one !== two
  return isNot(one) !== isNot(two) && withoutNot(one) === withoutNot(two)
}

/** `drafts` in the order they came. `needs`: in how many of them something else has to stand, before it's in doubt. */
export function settle(final: string, drafts: string[], needs: number = WAVERS.drafts): { words: string; unsure: Unsure[] } {
  const words = tokens(final), before = [...words], all = drafts.map(tokens), unsure: Unsure[] = []
  words.forEach((word, at) => {
    const seen = all.flatMap((draft) => { const its = atItsPlace(draft, before, at); return its === undefined ? [] : [its] })
    // The same digits, and only the mark is gone.
    const marked = digits(word) && !/\d[.:]\d/.test(word) ? seen.findLast((one) => digits(one) === digits(word) && /\d[.:]\d/.test(one)) : undefined
    if (marked) { words[at] = marked; return }
    const others = seen.filter((one) => differ(word, one)), other = others.at(-1)
    if (other !== undefined && others.length >= needs) unsure.push({ word: word.replaceAll(/[.,!?;:]+$/g, ''), or: other.replaceAll(/[.,!?;:]+$/g, '') })
  })
  return { words: words.join(' '), unsure }
}

/** What's asked when it matters: "Sorry, was that 15 or 50?" */
export const askWhich = ({ word, or }: Unsure) => (or === undefined ? `Sorry, did you say “${bare(word)}”?` : isNot(bare(word)) || isNot(bare(or)) ? `Sorry, did you say “${bare(word)}” or “${bare(or)}”?` : `Sorry, was that ${word} or ${or}?`)
