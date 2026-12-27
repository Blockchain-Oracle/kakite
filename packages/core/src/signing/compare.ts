// Do two readings of the same clip say the same thing? Wording may differ. Facts may not.

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const NOT = new Set(['not', 'no', 'never', 'none', 'nobody', 'nothing', 'nowhere', 'neither', 'without', 'cannot', 'unable'])
const listOf = (words: string) => new Set(words.split(' '))
const WHEN = listOf(
  'monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday tonight morning afternoon evening noon midnight am pm january february march april may june july august september october november december',
)
// Too common to say anything about whether two sentences mean the same.
const FILLER = listOf(
  'a an the is are was were be been am i you he she it we they me him her us them my your his its our their to of in on at for and or but so that this will would can could should do does did have has had with from by as if there here just very really please o clock',
)

/** Below this share of words in common, two readings are about different things. */
const ENOUGH_IN_COMMON = 0.5

type Word = { shown: string; plain: string; fact: boolean; /** The first word of a sentence, whose capital says nothing. */ first: boolean }

const plainOf = (shown: string) => {
  const low = shown.toLowerCase().replaceAll('’', "'").replaceAll(/^[^a-z0-9$]+|[^a-z0-9%]+$/g, '')
  if (low.endsWith("n't") || low === 'cant') return 'not'
  const bare = low.replace(/'(?:s|ll|m|re|ve|d)$/, '').replaceAll(/[^a-z0-9:.%$]/g, '').replaceAll(/(?<!\d)\.|\.(?!\d)/g, '')
  const number = NUMBERS.indexOf(bare)
  if (number >= 0) return String(number)
  return NOT.has(bare) ? 'not' : bare
}

/** "In May" is a month. "You may bring one guest" isn't. */
const BEFORE_A_MONTH = listOf('in of by until till since last next')
const isMonth = (shown: string, before: string, after: string, isFirst: boolean) =>
  (shown.startsWith('May') && !isFirst) || BEFORE_A_MONTH.has(before.toLowerCase()) || /\d/.test(before) || /^\d/.test(after)

function wordsOf(text: string): Word[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((shown, i, all) => {
      const plain = plainOf(shown)
      const before = all[i - 1] ?? ''
      // "Dr. Bello" is a name, not a new sentence.
      const startsSentence = i === 0 || (/[.!?]["”]?$/.test(before) && !/^(?:dr|mrs?|ms|prof|st)\.$/i.test(before))
      // "Good morning" isn't a time.
      const isGreeting = /^good$/i.test(before)
      // A new line often starts with a capital: "Regards, The office".
      const isName = /^\p{Lu}\p{L}+/u.test(shown) && !startsSentence && !/^(?:the|an?|your|our|my|we|you|it|this|that|these|if|and|or|please|to|for|from|there)$/.test(plain)
      return { shown: shown.replaceAll(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}%]+$/gu, ''), plain, fact: plain === 'not' || /\d/.test(plain) || (WHEN.has(plain) && !isGreeting && (plain !== 'may' || isMonth(shown, before, all[i + 1] ?? '', startsSentence))) || isName, first: startsSentence }
    })
    .filter(({ plain }) => plain)
}

/** A day, a month, a time, a number or a "not", in one word. */
export const isFactWord = (word: string) => {
  const plain = plainOf(word)
  return plain === 'not' || /\d/.test(plain) || WHEN.has(plain)
}

export const isNotWord = (word: string) => plainOf(word) === 'not'

/** The words a misread would hurt most: names, days, times, numbers and "not", as written. */
export const factsIn = (text: string) => [...new Set(wordsOf(text).flatMap(({ shown, fact }) => (fact ? [shown] : [])))]

// "cook", "cooks" and "cooked", "egg" and "eggs". Maria and Marta stay two people.
const stem = (word: string) => word.replace(/(?<=[a-z]{3})(?:ings?|e[dsr]|s|e|y)$/, '')

const exactly = (word: string) => word

/** What's in `from` but not in `what`. Facts are matched exactly: Maria isn't Marta. */
const takeAway = (from: Word[], what: Word[], as = exactly) => {
  const left = what.map(({ plain }) => as(plain))
  return from.filter(({ plain }) => {
    const found = left.indexOf(as(plain))
    if (found >= 0) left.splice(found, 1)
    return found < 0
  })
}

/** What sentences often begin with. Anything else there may be a name. */
const STARTERS = listOf(
  'hi hello hey yes yeah ok okay sure sorry thanks thank welcome maybe perhaps also then now when where what who why how which again still however because since after before while until once let lets good great nice right well oh wow all any every some',
)
/** "Maria called." and "Marta called.": both begin with a word the other doesn't have, so it's probably who. */
function firstsThatDiffer(a: Word[], b: Word[]) {
  const mayBeName = ({ first, fact, plain }: Word) => first && !fact && !FILLER.has(plain) && !STARTERS.has(plain)
  const [inA, inB] = [takeAway(a, b, stem).filter(mayBeName), takeAway(b, a, stem).filter(mayBeName)]
  return inA.length > 0 && inB.length > 0 ? { inA, inB } : { inA: [], inB: [] }
}

const content = (words: Word[]) => words.filter(({ plain }) => !FILLER.has(plain))

/** How much of what they say they both say, 0 to 1. */
function inCommon(a: Word[], b: Word[]) {
  const [aContent, bContent] = [content(a), content(b)]
  const most = Math.max(aContent.length, bContent.length)
  return most === 0 ? 1 : (aContent.length - takeAway(aContent, bContent, stem).length) / most
}

/** "Can we meet?" and "We can meet." have the same words. */
const asks = (text: string) => text.includes('?')

export type Comparison = {
  same: boolean
  /** The words in the first reading that the second one doesn't have, as written. */
  onlyInFirst: string[]
  onlyInSecond: string[]
}

export function compareReadings(first: string, second: string): Comparison {
  const [a, b] = [wordsOf(first), wordsOf(second)]
  // A name in one is matched by the same word in the other, capital or not.
  const firsts = firstsThatDiffer(a, b)
  const missingFromB = [...firsts.inA, ...takeAway(a.filter(({ fact }) => fact), b)]
  const missingFromA = [...firsts.inB, ...takeAway(b.filter(({ fact }) => fact), a)]
  const [aContent, bContent] = [content(a), content(b)]

  if (inCommon(a, b) < ENOUGH_IN_COMMON)
    return {
      same: false,
      onlyInFirst: takeAway(aContent, bContent, stem).map(({ shown }) => shown),
      onlyInSecond: takeAway(bContent, aContent, stem).map(({ shown }) => shown),
    }
  return {
    same: missingFromA.length === 0 && missingFromB.length === 0 && asks(first) === asks(second),
    onlyInFirst: missingFromB.map(({ shown }) => shown),
    onlyInSecond: missingFromA.map(({ shown }) => shown),
  }
}

/** Nobody is there to notice a sentence that was left out, so a whole video is held to more than one sentence is. */
const NEARLY_ALL = 0.6
export const saysTheSame = (first: string, second: string) => compareReadings(first, second).same && inCommon(wordsOf(first), wordsOf(second)) >= NEARLY_ALL

const DAYS = listOf('monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday january february april june july september october november december')
/** Numbers said in words that no short list can add up. */
const SAID_IN_WORDS = /\b(?:thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen|half|quarter|third|first|second|once|twice|both|couple|pair|o['’]?clock)\b/i

function hardFacts(text: string) {
  const plain = wordsOf(text).map((word) => word.plain)
  return {
    isNot: plain.includes('not'),
    days: new Set(plain.filter((word) => DAYS.has(word))),
    numbers: new Set(plain.flatMap((word) => word.replaceAll(/(?<=\d),(?=\d{3})/g, '').match(/\d+/g) ?? []).map(Number)),
  }
}
/** Its days and numbers, one by one and in plain digits. */
export function daysAndNumbersIn(text: string): ReadonlySet<string> {
  const { days, numbers } = hardFacts(text)
  return new Set([...days, ...[...numbers].map(String)])
}
const isSame = <Item>(one: Set<Item>, other: Set<Item>) => one.size === other.size && [...one].every((item) => other.has(item))

/**
 * Did whoever rewrote this leave its days, its numbers and its "not" alone? Checked here, whatever the rewriting model says about itself.
 * Names aren't: a misread one may have been put right, and that's marked on screen.
 */
export function factsKept(from: string, to: string) {
  const [was, now] = [hardFacts(from), hardFacts(to)]
  if (was.isNot !== now.isNot || !isSame(was.days, now.days)) return false
  return SAID_IN_WORDS.test(from) || SAID_IN_WORDS.test(to) || isSame(was.numbers, now.numbers)
}

/** What a message written from a sentence left out of it, and what it says that nobody did. Days, numbers and "not". */
export type Changed = { lost: string[]; added: string[] }

/** `around` is what they were answering, which a message may take a day or a number from. A "not" has to be signed. */
export function factsChanged(from: string, to: string, around = ''): Changed {
  const [was, now, near] = [hardFacts(from), hardFacts(to), hardFacts(around)]
  // Written out, a number can't be compared, so it's left alone.
  const isInWords = [from, to, around].some((text) => SAID_IN_WORDS.test(text))
  const all = ({ isNot, days, numbers }: ReturnType<typeof hardFacts>) => [...(isNot ? ['not'] : []), ...days, ...(isInWords ? [] : [...numbers].map(String))]
  const [said, written, theirs] = [all(was), all(now), all(near)]
  return { lost: said.filter((fact) => !written.includes(fact)), added: written.filter((fact) => !said.includes(fact) && (fact === 'not' || !theirs.includes(fact))) }
}
