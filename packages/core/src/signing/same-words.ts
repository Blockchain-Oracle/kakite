// Do two readings of the same film say the same thing? Wording may differ. Facts may not.
import { digitsIn, numbersInOrder, numbersMadeUp, numberWordsMadeUp } from './same-numbers.ts'
import { listOf, ONLY_ZEROS, PLACE_IN_LIST, SAID_IN_WORDS, wordsOf, type Changed, type Word } from './words-of.ts'

// Too common to say anything about whether two sentences mean the same.
const FILLER = listOf(
  'a an the is are was were be been am i you he she it we they me him her us them my your his its our their to of in on at for and or but so that this will would can could should do does did have has had with from by as if there here just very really please o clock',
)

/** Below this share of words in common, two readings are about different things. */
const ENOUGH_IN_COMMON = 0.5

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
const mayBeName = ({ first, fact, plain }: Word) => first && !fact && !FILLER.has(plain) && !STARTERS.has(plain)
function firstsThatDiffer(a: Word[], b: Word[]) {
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
  const missingFromB = [
    ...firsts.inA,
    ...takeAway(
      a.filter(({ fact }) => fact),
      b,
    ),
  ]
  const missingFromA = [
    ...firsts.inB,
    ...takeAway(
      b.filter(({ fact }) => fact),
      a,
    ),
  ]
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

const DAYS = listOf(
  'monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday january february april june july september october november december',
)
function hardFacts(text: string) {
  const words = wordsOf(text.replaceAll(PLACE_IN_LIST, '').replaceAll(ONLY_ZEROS, '')),
    plain = words.map((word) => word.plain)
  return {
    /** "Which one?" has a one in it, and no number. */
    saysOne: words.some(({ shown }) => shown.toLowerCase() === 'one'),
    isNot: plain.includes('not'),
    days: new Set(plain.filter((word) => DAYS.has(word))),
    numbers: new Set(
      plain.flatMap((word) => word.replaceAll(/(?<=\d),(?=\d{3})/g, '').match(/\d+/g) ?? []).map(Number),
    ),
  }
}
/** `around` is what they were answering, which a message may take a day or a number from. A "not" has to be signed. */
export function factsChanged(from: string, to: string, around = ''): Changed {
  const [was, now, near] = [hardFacts(from), hardFacts(to), hardFacts(around)]
  // Written out, a number can't be compared, so it's left alone.
  const isInWords = [from, to, around].some((text) => SAID_IN_WORDS.test(text))
  const all = ({ isNot, days, numbers }: ReturnType<typeof hardFacts>) => [
    ...(isNot ? ['not'] : []),
    ...days,
    ...(isInWords ? [] : [...numbers].map(String)),
  ]
  const [said, written, theirs] = [all(was), all(now), all(near)]
  const isOnlyAWord = (fact: string) => fact === '1' && (was.saysOne || now.saysOne)
  return {
    lost: said.filter((fact) => !written.includes(fact) && !isOnlyAWord(fact)),
    added: written.filter(
      (fact) => !said.includes(fact) && !isOnlyAWord(fact) && (fact === 'not' || !theirs.includes(fact)),
    ),
  }
}

const sentencesOf = (text: string) =>
  [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)]
    .map(({ segment }) => segment.trim())
    .filter(Boolean)
const inSentences = (text: string) =>
  sentencesOf(text).map((shown) => {
    const words = wordsOf(shown)
    return {
      shown,
      isNot: words.some(({ plain }) => plain === 'not'),
      says: content(words).filter(({ plain }) => plain !== 'not'),
    }
  })
/** One sentence can become two, and two can become one. So it's enough that the shorter one is mostly in the longer one. */
const isAbout = (a: Word[], b: Word[]) => {
  const least = Math.min(a.length, b.length)
  return least > 0 && (a.length - takeAway(a, b, stem).length) / least >= ENOUGH_IN_COMMON
}

/** The sentence where a yes became a no, or a no became a yes. As it is now. One that was only left out isn't one of these. */
function turnedIn(old: ReturnType<typeof inSentences>, now: ReturnType<typeof inSentences>) {
  /** "Hi Sam," was the beginning of one that had a "not", and the other half still has it. */
  const isKept = (one: (typeof old)[number]) =>
    now.some(({ says, isNot }) => isNot === one.isNot && isAbout(one.says, says))
  const turned = now.find(({ says, isNot }) => {
    const same = old.filter((one) => isAbout(one.says, says))
    return same.some((one) => !isKept(one)) && same.every((one) => one.isNot !== isNot)
  })
  return turned?.shown
}
/** How much of the first one is in the second, from 0 to 1. */
const alike = (a: Word[], b: Word[]) => (a.length ? (a.length - takeAway(a, b, stem).length) / a.length : 0)
/** In a text that was made short: what's left out is left out on purpose, and what stays still has to say the same. "Don't take the blue one. Take the red one." isn't "Take the blue one.", so it's held against the sentence that's most like it. */
export function turnedInShort(from: string, to: string) {
  const [old, now] = [inSentences(from), inSentences(to)]
  const nearest = ({ says }: (typeof now)[number], isNot: boolean) =>
    Math.max(0, ...old.filter((one) => one.isNot === isNot).map((one) => alike(says, one.says)))
  return (
    turnedIn(old, now) ??
    now.find((one) => {
      const other = nearest(one, !one.isNot)
      return other >= ENOUGH_IN_COMMON && other > nearest(one, one.isNot)
    })?.shown
  )
}

/** The same in two texts that say all of it. */
export function turnedAround(from: string, to: string) {
  const [old, now] = [inSentences(from), inSentences(to)],
    turned = turnedIn(old, now)
  if (turned) return turned
  // Written so differently that no sentence is like one before.
  const [was, is] = [old, now].map((all) => all.some(({ isNot }) => isNot))
  if (was === is) return undefined
  return (
    now.find(({ shown, isNot }) => (is ? isNot : !old.some((one) => one.shown === shown)))?.shown ??
    (is ? to : undefined)
  )
}

/** "Not", in the languages people here write most. It only makes what's shown more careful. */
const NOT_ELSEWHERE =
  /(?<!\p{L})(?:no|nunca|jamás|nada|nadie|ni|ne|n['’]|pas|jamais|rien|nicht|kein(?:e[nmrs]?)?|nie|nichts|não|nem|ninguém|non|mai|niente|nessuno|niet|geen|nooit|inte|ikke|değil|hayır|hapana)(?!\p{L})/iu
/** The languages these words are from. In any other nobody can look. */
export const knowsNot = (language: string) =>
  ['es', 'fr', 'de', 'pt', 'it', 'nl', 'sv', 'nb', 'no', 'da', 'tr', 'sw', 'ca'].includes(language)
export const hasNot = (text: string, isEnglish = true) =>
  isEnglish ? inSentences(text).some(({ isNot }) => isNot) : NOT_ELSEWHERE.test(text)

const lineByLine = (text: string) => text.replaceAll(PLACE_IN_LIST, '').split('\n').flatMap(wordsOf)
const namesOnlyIn = (some: Word[], others: Word[]) => {
  const known = new Set(others.map(({ plain }) => stem(plain)))
  return [...new Set(some.filter(({ name, plain }) => name && !known.has(stem(plain))).map(({ shown }) => shown))]
}
/** The names a message left out, and the ones in it that nobody signed. As written. */
export function namesChanged(from: string, to: string): Changed {
  const [was, now] = [lineByLine(from), lineByLine(to)]
  return { lost: namesOnlyIn(was, now), added: namesOnlyIn(now, was) }
}

/** Which time of the day, when there's one. "Good morning" is a greeting, and "I am" is no hour. */
const PART_OF_DAY = listOf('morning afternoon evening tonight noon midnight night')
const partsOfDay = (text: string) =>
  wordsOf(text).flatMap(({ plain }, i, all) => {
    if (PART_OF_DAY.has(plain)) return /^good$/.test(all[i - 1]?.plain ?? '') ? [] : [plain]
    const its = /^(?:[\d:.]+)?(am|pm)$/.exec(plain)
    return its && (/^\d/.test(plain) || /\d$/.test(all[i - 1]?.plain ?? '')) ? [its[1]!] : []
  })
type Placed = {
  /** What it's about, without its "not"s. */ says: string[]
  /** So many of those words stand before each "not". */ nots: number[]
}
function placedIn(text: string): Placed {
  const says: string[] = [],
    nots: number[] = []
  for (const { plain } of wordsOf(text))
    if (plain === 'not') nots.push(says.length)
    else if (!FILLER.has(plain)) says.push(stem(plain))
  return { says, nots }
}
/** French says it in two halves, "ne … pas", and Spanish says "no … nada". Together they're one. */
const HALF_A_NOT = 2
function placedElsewhere(text: string): Placed {
  const says: string[] = [],
    nots: number[] = []
  for (const { segment, isWordLike } of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(
    text.toLowerCase(),
  )) {
    if (!isWordLike) continue
    if (!NOT_ELSEWHERE.test(segment)) says.push(segment)
    else if (nots.length && says.length - nots.at(-1)! <= HALF_A_NOT) nots[nots.length - 1] = says.length
    else nots.push(says.length)
  }
  return { says, nots }
}
/** The words both of them have, in the same order: where each one stands in the first, and where in the second. */
function inBoth(a: readonly string[], b: readonly string[]): [number, number][] {
  const long = Array.from({ length: a.length + 1 }, () => Array.from<number>({ length: b.length + 1 }).fill(0))
  for (let i = a.length - 1; i >= 0; i -= 1)
    for (let k = b.length - 1; k >= 0; k -= 1)
      long[i]![k] = a[i] === b[k] ? long[i + 1]![k + 1]! + 1 : Math.max(long[i + 1]![k]!, long[i]![k + 1]!)
  const pairs: [number, number][] = []
  for (let i = 0, k = 0; i < a.length && k < b.length;)
    if (a[i] === b[k]) pairs.push([i++, k++])
    else if (long[i + 1]![k]! >= long[i]![k + 1]!) i += 1
    else k += 1
  return pairs
}
const inWords = (text: string) => text.split(/\s+/).filter(Boolean),
  unmarked = (word: string) => word.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '')
/** Two people's words were taken for one sentence, and it was cut. Heard again as a whole, each of them gets what's theirs of it. */
export function sharedOut(pieces: readonly string[], now: string): string[] {
  const all = inWords(now),
    was = pieces.map(inWords),
    pairs = inBoth(was.flat().map(unmarked), all.map(unmarked))
  let upTo = 0
  const ends = was.map((piece, i) => {
    upTo += piece.length
    if (i === was.length - 1) return all.length
    // Between the last word of it that's still there and the first one of the next piece, as many as there were.
    const last = pairs.findLast(([at]) => at < upTo),
      next = pairs.find(([at]) => at >= upTo)
    return Math.min(next?.[1] ?? all.length, (last ? last[1] + 1 : 0) + upTo - (last ? last[0] + 1 : 0))
  })
  return ends.map((end, i) => all.slice(i ? ends[i - 1] : 0, end).join(' '))
}
const isSameRow = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((one, i) => one === b[i])
const isSameSet = (a: readonly unknown[], b: readonly unknown[]) =>
  new Set(a).symmetricDifference(new Set(b)).size === 0
/** The same things in both, and another one comes first now: "15, not 50" and "50, not 15". */
const isTurnedRound = (a: readonly unknown[], b: readonly unknown[]) => isSameSet(a, b) && !isSameRow(a, b)
/** "I can come Monday but I can't come Tuesday": the "not" belongs to Tuesday. It isn't enough that there's one. */
function isNotElsewhere(was: Placed, now: Placed) {
  if (was.nots.length !== now.nots.length) return true
  const both = inBoth(was.says, now.says),
    before = (nots: number[], side: 0 | 1) => nots.map((at) => both.filter((pair) => pair[side] < at).length)
  return !isSameRow(before(was.nots, 0), before(now.nots, 1))
}
const daysInOrder = (text: string) => wordsOf(text).flatMap(({ plain }) => (DAYS.has(plain) ? [plain] : []))
/** What somebody was heard saying, and what they're heard saying now. Is a "not", a number, a day or a name another one, or does it belong to something else now? Then whoever saw it signed has to be told. "Fourteen" and "14" are the same. */
export function saysOther(was: string, now: string, isEnglish: boolean) {
  if (isTurnedRound(numbersInOrder(was), numbersInOrder(now))) return true
  if (!isEnglish)
    return (
      isNotElsewhere(placedElsewhere(was), placedElsewhere(now)) || !isSameSet([...digitsIn(was)], [...digitsIn(now)])
    )
  const old = placedIn(was),
    its = placedIn(now),
    [then, later] = [partsOfDay(was), partsOfDay(now)]
  return (
    isNotElsewhere(old, its) ||
    !isSameRow(daysInOrder(was), daysInOrder(now)) ||
    (then.length === later.length && !isSameRow(then, later)) ||
    namesChanged(was, now).added.length > 0 ||
    // "Tell Maria that Tunde is here" has the same words as "Tell Tunde that Maria is here".
    (isSameRow(old.says.toSorted(), its.says.toSorted()) && !isSameRow(old.says, its.says)) ||
    [
      [was, now],
      [now, was],
    ].some(([one, other]) => numbersMadeUp(one!, other!).length > 0 || numberWordsMadeUp(one!, other!).length > 0)
  )
}

/** Where one thought ends and another begins, in the languages where a "not" can be found. */
const THEN =
  /[.!?;]+|(?<!\p{L})(?:but|because|pero|sino|porque|mais|car|aber|sondern|weil|denn|ma|però|perché|mas|porém|maar|omdat|men|eftersom|fordi|ama|fakat|çünkü|lakini|kwa sababu|però|sinó|perquè)(?!\p{L})/iu
/** "I can't come Monday and I can come Tuesday" are two thoughts, too. In "bread and milk" it's only one, so that's looked at more closely. */
const AND: Record<string, string> = {
  en: 'and',
  es: 'y|e',
  fr: 'et',
  de: 'und',
  pt: 'e',
  it: 'e|ed',
  nl: 'en',
  sv: 'och',
  nb: 'og',
  no: 'og',
  da: 'og',
  tr: 've',
  sw: 'na',
  ca: 'i',
}
const LEAST_IN_A_THOUGHT = 3
const howMany = (all: Thought[]) => all.filter(({ isNot }) => isNot).length
type Thought = { isNot: boolean; words: number }
const thoughtsIn = (text: string, isEnglish: boolean, ands?: string): Thought[] =>
  text
    .split(ands ? new RegExp(String.raw`${THEN.source}|(?<!\p{L})(?:${ands})(?!\p{L})`, 'iu') : THEN)
    .filter((one) => /\p{L}/u.test(one))
    .map((one) => ({ isNot: hasNot(one, isEnglish), words: one.trim().split(/\s+/).length }))
/** A "not" that the translation hasn't got. Thought by thought where both have as many of them, so one "not" doesn't stand in for another. `other`: the one of the two languages that isn't English. */
export function isNotLost(from: string, to: string, isFromEnglish: boolean, other = '') {
  const its = AND[other],
    [closely, now] = its
      ? [
          thoughtsIn(from, isFromEnglish, isFromEnglish ? AND.en : its),
          thoughtsIn(to, !isFromEnglish, isFromEnglish ? its : AND.en),
        ]
      : [[], []]
  // It belongs to something else now, or the thought that lost it stands there as one of its own.
  if (
    closely.length === now.length &&
    closely.some(
      ({ isNot }, i) =>
        isNot &&
        !now[i]!.isNot &&
        (now[i]!.words >= LEAST_IN_A_THOUGHT || now.some((one, k) => one.isNot && !closely[k]!.isNot)),
    )
  )
    return true
  const [had, has] = [thoughtsIn(from, isFromEnglish), thoughtsIn(to, !isFromEnglish)]
  return had.length === has.length ? had.some(({ isNot }, i) => isNot && !has[i]!.isNot) : howMany(had) > howMany(has)
}
