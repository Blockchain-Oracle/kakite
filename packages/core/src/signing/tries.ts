// Somebody was shown how to sign something, and tried it. Is what was read the same?
/** What signs leave out, and what's put in differently every time it's read. They count only when there's nothing else. */
const SMALL = new Set(
  'a an the is are was were am be to of in on at for do does did doing will it its i you we me my your and so'.split(
    ' ',
  ),
)
const NUMBERS =
    'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
      ' ',
    ),
  TENS = 'thirty forty fifty sixty seventy eighty ninety'.split(' ')
const numberOf = (word: string) => {
  const at = NUMBERS.indexOf(word),
    ten = TENS.indexOf(word)
  return at >= 0 ? String(at) : ten >= 0 ? String((ten + 3) * 10) : word
}
const wordsIn = (said: string) =>
  said
    .toLowerCase()
    .replaceAll('’', "'")
    .replaceAll(/\bthanks\b/g, 'thank you')
    .replaceAll(/\b(?:can't|cannot)\b/g, 'can not')
    .replaceAll(/n't\b/g, ' not')
    .replaceAll(/'(?:s|m|re|ve|ll|d)\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => numberOf(word).replace(/(?<=\p{L}{3})(?:ing|ed|s)$/u, ''))

/* What turns a sentence into another one, however many of its words are right. */
const SAYS_NOT = /^(?:not|no|never|none|nothing|nobody|without|neither|nor)$/
const saysNot = (words: string[]) => words.some((word) => SAYS_NOT.test(word))
const numbersIn = (words: string[]) => words.filter((word) => /\p{N}/u.test(word)).join(' ')
const WHO: Record<string, string> = {
  i: 'i',
  me: 'i',
  my: 'i',
  mine: 'i',
  you: 'you',
  your: 'you',
  he: 'he',
  him: 'he',
  his: 'he',
  she: 'she',
  her: 'she',
  they: 'they',
  them: 'they',
  their: 'they',
  we: 'we',
  us: 'we',
  our: 'we',
}
const whoIn = (words: string[]) => words.flatMap((word) => WHO[word] ?? [])
/** "Love you" leaves somebody out, and that's how it's signed. "You love me" puts them the other way round. */
const isWithin = (some: string[], all: string[]) => {
  let at = 0
  for (const one of all) if (one === some[at]) at += 1
  return at === some.length
}
const means = (a: string[], b: string[]) => {
  const [one, other] = [whoIn(a), whoIn(b)]
  return saysNot(a) === saysNot(b) && numbersIn(a) === numbersIn(b) && (isWithin(one, other) || isWithin(other, one))
}

/** All of it, most of it, or something else. */
export type Try = 'same' | 'nearly' | 'else'
const SAME = 0.75,
  NEARLY = 0.4
export function howClose(shown: string, read: string): Try {
  const [a, b] = [wordsIn(shown), wordsIn(read)],
    isAllSmall = a.every((word) => SMALL.has(word)),
    counts = (words: string[]) => (isAllSmall ? words : words.filter((word) => !SMALL.has(word)))
  const its = counts(a),
    other = counts(b),
    left = [...other],
    both = its.filter((word) => {
      const at = left.indexOf(word)
      if (at >= 0) left.splice(at, 1)
      return at >= 0
    }).length
  const part = both / Math.max(its.length, other.length, 1)
  if (part < NEARLY) return 'else'
  return part >= SAME && means(a, b) ? 'same' : 'nearly'
}
