// What was heard, held against its own drafts. The end can be worse than the middle: "14.50" stood in every draft, and "1450" at the end.
// And a number, a day or a "not" that kept changing isn't sure, also when whoever heard it says it is.
import { WAVERS } from './numbers.ts'

export type Unsure = {
  /** As it stands there now. */ word: string
  /** What it was, too. Nothing: the whole of it wasn't clear. */ or?: string
}

const tokens = (words: string) => words.split(/\s+/).filter(Boolean)
const bare = (word: string) =>
  word
    .toLowerCase()
    .replaceAll('’', "'")
    .replaceAll(/^[^\p{L}\p{N}$€£₦]+|[^\p{L}\p{N}%]+$/gu, '')
const digits = (word: string) => word.replaceAll(/\D/g, '')
const DAYS = new Set(
  'monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday january february march april may june july august september october november december'.split(
    ' ',
  ),
)
/** "Can't" and "can", "isn't" and "is", "won't" and "will". One small sound between them, and the opposite. */
const NEGATED: Record<string, string> = { "can't": 'can', cannot: 'can', "won't": 'will' }
const isNot = (word: string) => word in NEGATED || word.endsWith("n't") || word === 'not'
const withoutNot = (word: string) => NEGATED[word] ?? word.replace(/n't$/, '')

/** The word at that place in a draft: behind the same word, and near where it stands now. One that's still in its own place is another word: "not on Tuesday, on Thursday". */
function atItsPlace(draft: string[], final: string[], at: number) {
  const before = final[at - 1]
  const all = draft.flatMap((word, i) =>
    Math.abs(i - at) <= WAVERS.near &&
    (i ? bare(draft[i - 1]!) : undefined) === (before === undefined ? undefined : bare(before)) &&
    (i === at || bare(word) !== bare(final[i] ?? ''))
      ? [i]
      : [],
  )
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
export function settle(
  final: string,
  drafts: string[],
  needs: number = WAVERS.drafts,
): { words: string; unsure: Unsure[] } {
  const words = tokens(final),
    before = [...words],
    all = drafts.map(tokens),
    unsure: Unsure[] = []
  words.forEach((word, at) => {
    const seen = all.flatMap((draft) => {
      const its = atItsPlace(draft, before, at)
      return its === undefined ? [] : [its]
    })
    // The same digits, and only the mark is gone.
    const marked =
      digits(word) && !/\d[.:]\d/.test(word)
        ? seen.findLast((one) => digits(one) === digits(word) && /\d[.:]\d/.test(one))
        : undefined
    if (marked) {
      words[at] = marked
      return
    }
    const others = seen.filter((one) => differ(word, one)),
      other = others.at(-1)
    if (other !== undefined && others.length >= needs)
      unsure.push({ word: word.replaceAll(/[.,!?;:]+$/g, ''), or: other.replaceAll(/[.,!?;:]+$/g, '') })
  })
  return { words: words.join(' '), unsure }
}

const isNumber = (word: string) => /\d/.test(word),
  withoutEnd = (word: string) => word.replaceAll(/[.,!?;:]+$/g, '')
/** The places of the words that the others don't have. */
const without = (some: string[], others: string[]) => {
  const left = [...others]
  return some.flatMap((word, i) => {
    const at = left.indexOf(word)
    if (at < 0) return [i]
    left.splice(at, 1)
    return []
  })
}
/** Two that heard the same sentence to its end, so nothing in it is still growing: "15" and "150" can't both be right, and neither can "I will go" and "I will not go". */
export function disagree(ours: string, theirs: string): Unsure[] {
  const [mine, other] = [tokens(ours), tokens(theirs)],
    bares = mine.map(bare),
    others = other.map(bare)
  const [onlyMine, onlyTheirs] = [without(bares, others), without(others, bares)],
    numbers = onlyTheirs.filter((i) => isNumber(others[i]!))
  // Whoever is further away often misses one altogether. That says nothing.
  const wrong = onlyMine
    .filter((i) => isNumber(bares[i]!))
    .flatMap((i, k): Unsure[] => {
      const its = numbers[k]
      return its === undefined || digits(bares[i]!) === digits(others[its]!)
        ? []
        : [{ word: withoutEnd(mine[i]!), or: withoutEnd(other[its]!) }]
    })
  const [notMine, notTheirs] = [bares.findIndex(isNot), others.findIndex(isNot)]
  if (notMine < 0 === notTheirs < 0) return wrong
  if (notMine >= 0) {
    const word = bares[notMine]!
    return [
      ...wrong,
      {
        word: withoutEnd(mine[notMine]!),
        ...(word !== 'not' && others.includes(withoutNot(word)) && { or: withoutNot(word) }),
      },
    ]
  }
  // The word in ours that they heard a "not" at: "will", and there it was "will not".
  const word = others[notTheirs]!,
    beside = word === 'not' ? others[notTheirs - 1] : withoutNot(word),
    at = bares.indexOf(beside ?? '')
  return [
    ...wrong,
    at >= 0
      ? {
          word: withoutEnd(mine[at]!),
          or: word === 'not' ? `${withoutEnd(other[notTheirs - 1]!)} not` : withoutEnd(other[notTheirs]!),
        }
      : { word: withoutEnd(mine.at(-1) ?? ''), or: withoutEnd(other[notTheirs]!) },
  ]
}

/** What's asked when it matters: "Sorry, was that 15 or 50?" */
export const askWhich = ({ word, or }: Unsure) =>
  or === undefined
    ? `Sorry, did you say “${bare(word)}”?`
    : [word, or].some((one) => tokens(one).some((its) => isNot(bare(its))))
      ? `Sorry, did you say “${bare(word)}” or “${bare(or)}”?`
      : `Sorry, was that ${word} or ${or}?`
