// The same signing, read twice. Before anything goes out by itself, both readings have to say the same where it matters: not, who, how many and when.
const NOT =
  /\b(?:not|no|never|none|nobody|nothing|without|stop|cancel|except|unless|(?:do|does|did|is|are|was|were|has|have|had|ca|could|wo|would|should)n[’']?t|cannot)\b/gi
const NUMBERS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
  'hundred',
  'thousand',
  'million',
  'half',
  'quarter',
  'dozen',
]
const WHEN = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
  'today',
  'tomorrow',
  'yesterday',
  'tonight',
  'morning',
  'afternoon',
  'evening',
  'night',
  'noon',
  'midnight',
  'am',
  'pm',
  'next',
  'last',
  'before',
  'after',
  'week',
  'month',
  'year',
  'weekend',
  'hour',
  'minute',
  'early',
  'late',
  'earlier',
  'later',
  'soon',
  'now',
]
const HEAVY = new Set([...NUMBERS, ...WHEN])

const plain = (word: string) =>
  word
    .toLowerCase()
    .replaceAll(/[’']s$/g, '')
    .replaceAll(/[^\p{L}\p{N}:.@]/gu, '')
    .replace(/[.:]+$/, '')
const wordsIn = (said: string) =>
  said
    .split(/[\s,;!?()“”"—–-]+/)
    .map((word) => ({
      word: plain(word),
      isName: /^\p{Lu}/u.test(word) && plain(word) !== 'i' && !/^I[’']/.test(word),
    }))
    .filter(({ word }) => word)
const heavy = (word: string) =>
  /\d/.test(word) || word.includes('@') || HEAVY.has(word) || HEAVY.has(word.replace(/s$/, ''))

const nots = (said: string) => (said.match(NOT) ?? []).length

/** Every word with a capital has to be in the other one too, the first of a sentence as well: it can be a name. When it isn't sure, it says no, and then somebody is asked. */
export function agrees(first: string, second: string): boolean {
  const one = wordsIn(first),
    other = wordsIn(second)
  if (!one.length || !other.length || nots(first) !== nots(second)) return false
  const all = (its: typeof one) => new Set(its.map(({ word }) => word)),
    inOne = all(one),
    inOther = all(other)
  const isIn = (its: typeof one, there: Set<string>) =>
    its.every(({ word, isName }) => !(isName || heavy(word)) || there.has(word))
  if (!isIn(one, inOther) || !isIn(other, inOne)) return false
  // And it has to be about the same thing.
  const both = [...inOne].filter((word) => inOther.has(word)).length
  return both * 2 >= Math.max(inOne.size, inOther.size)
}
