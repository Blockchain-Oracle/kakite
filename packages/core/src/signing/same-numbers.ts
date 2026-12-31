// Do two texts have the same numbers? However they're written: 3:30, half past three and 15:30.
import { NUMBERS, ONLY_ZEROS, PLACE_IN_LIST, SAID_IN_WORDS, wordsOf, type Changed } from './words-of.ts'

const isDigit = (code: number) => /\p{Nd}/u.test(String.fromCodePoint(code))
/** ٣ and ३ are 3: every writing has its ten digits in a row, so it's as many steps from the first. */
function valueOf(digit: string) {
  const code = digit.codePointAt(0)!
  let steps = 0
  while (steps < 9 && isDigit(code - steps - 1)) steps += 1
  return String(steps)
}
const inOurDigits = (text: string) => text.replaceAll(/\p{Nd}/gu, valueOf)
/** 1,200 and 1.200 and 1 200 are the same number, written in three countries. */
const IN_THREES = /(?<=\d)[,. \u00a0\u202f'’](?=\d{3}(?!\d))/g
export const digitsIn = (text: string) =>
  new Set(
    (
      inOurDigits(text)
        .replaceAll(PLACE_IN_LIST, '')
        .replaceAll(IN_THREES, '')
        .replaceAll(ONLY_ZEROS, '')
        .match(/\d+/g) ?? []
    ).map(Number),
  )
const AFTERNOON = /\d\s*p\.?m\b|\b(?:afternoon|evening|tonight)\b/i,
  HALF_A_DAY = 12

/** The numbers a translation lost or made up. Italian once turned 3:30 into 15:30. In the afternoon that's right, and otherwise it isn't. */
export function numbersChanged(english: string, other: string): Changed {
  const [was, now] = [digitsIn(english), digitsIn(other)],
    isLater = AFTERNOON.test(english)
  const said = new Set(wordsOf(english).flatMap(({ plain }) => (/^\d+$/.test(plain) ? [Number(plain)] : [])))
  const has = (number: number) => now.has(number) || (isLater && now.has(number + HALF_A_DAY))
  const mayBe = (number: number) =>
    was.has(number) || said.has(number) || (isLater && was.has(number - HALF_A_DAY)) || SAID_IN_WORDS.test(english)
  return {
    lost: [...was].filter((number) => !has(number)).map(String),
    added: [...now].filter((number) => !mayBe(number)).map(String),
  }
}

const TEENS = ['thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
  TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'],
  MANY: Record<string, number> = { thousand: 1_000, million: 1_000_000, billion: 1_000_000_000 }
/** Half past, half of it, half a dozen, half a million. A quarter past, a quarter to, a quarter of it. */
const PARTS: Record<string, number[]> = { half: [30, 50, 6, 500, 500_000], quarter: [15, 45, 25] }
/** What numbers that are written out can be in digits: "twenty-five" is 25, "two hundred and ten" is 210, "a quarter to four" is 3:45. */
function saidAsWords(text: string) {
  const all = new Set<number>()
  let whole = 0,
    now: number | undefined,
    isAfterTo = false
  const ends = () => {
    whole = 0
    now = undefined
  }
  for (const word of text.toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?/g) ?? []) {
    const small = NUMBERS.indexOf(word),
      teen = TEENS.indexOf(word),
      ten = TENS.indexOf(word),
      digits = /^\d/.test(word) ? Number(word) : undefined
    const its = digits ?? (small >= 0 ? small : teen >= 0 ? teen + 13 : ten >= 0 ? (ten + 2) * 10 : undefined)
    if (its !== undefined) {
      if (now !== undefined && digits === undefined && its < 100 && now % (its < 10 ? 10 : 100) === 0) now += its
      else {
        ends()
        now = its
      }
    } else if (word === 'hundred') now = (now ?? 1) * 100
    else if (word === 'dozen') now = (now ?? 1) * 12
    else if (MANY[word]) {
      whole += (now ?? 1) * MANY[word]
      now = 0
    } else if (word !== 'and') ends()
    if (now !== undefined) {
      all.add(whole + now)
      if (its !== undefined) all.add(its)
      if (isAfterTo && its) all.add(its - 1)
    }
    for (const part of PARTS[word] ?? []) all.add(part)
    isAfterTo = word === 'to'
  }
  return all
}
/** $15, 15 dollars, 15%. Never a time. */
const MONEY = /[$€£₦¥₹]\s*(\d+)|(\d+)\s*(?:%|[$€£₦¥₹]|(?:percent|dollars?|bucks|cents?|euros?|pounds?|naira|quid)\b)/gi,
  IS_MONEY = /^\s*(?:%|percent|dollars?|bucks|cents?|euros?|pounds?|naira|quid)\b/i
const moneyIn = (text: string) =>
  new Set(
    [...inOurDigits(text).replaceAll(IN_THREES, '').matchAll(MONEY)].map(([, before, after]) =>
      Number(before ?? after),
    ),
  )
/** The hour in 3:30, 15h30, 15 Uhr, 3 o'clock and 3 PM. */
const HOURS = /(?<![\d:.,])\d{1,2}(?=\s*(?:[:h]\d\d(?!\d)|h(?![a-z])|(?:\.\d\d)?\s*uhr\b|o['’]?clock\b|[ap]\.?m\b))/gi,
  LATER = /\b(?:afternoon|evening|tonight)\b/i
const hoursIn = (text: string) => new Set((inOurDigits(text).match(HOURS) ?? []).map(Number))
/** The same, or twelve hours later or earlier when it's a time: 3 PM and 15:00. Two eggs aren't fourteen. */
function isKnownIn(there: string, answer: string) {
  const [then, now] = [hoursIn(there), hoursIn(answer)],
    isLater = LATER.test(there) || LATER.test(answer),
    isTime = (number: number, other: number) => isLater || then.has(other) || now.has(number)
  const known = new Set([
      ...digitsIn(there),
      ...saidAsWords(there),
      ...wordsOf(there).flatMap(({ plain }) => (/^\d+$/.test(plain) ? [Number(plain)] : [])),
    ]),
    money = moneyIn(there)
  return (number: number, isMoney: boolean) =>
    known.has(number) ||
    (!isMoney &&
      [HALF_A_DAY, -HALF_A_DAY].some(
        (later) => known.has(number + later) && !money.has(number + later) && isTime(number, number + later),
      ))
}
/** The numbers in an answer that stand nowhere in what it answers. */
export function numbersMadeUp(there: string, answer: string) {
  const isKnown = isKnownIn(there, answer),
    money = moneyIn(answer)
  return [...digitsIn(answer)].filter((number) => !isKnown(number, money.has(number))).map(String)
}
/** The same for numbers that are written out. "One" by itself is mostly no number. */
const WRITTEN_OUT = new RegExp(
  String.raw`\b(?:(?:${[...NUMBERS, ...TEENS, ...TENS, 'hundred', ...Object.keys(MANY)].join('|')})\b(?:[\s-]+(?:and\s+)?)?)+`,
  'gi',
)
export function numberWordsMadeUp(there: string, answer: string) {
  const isKnown = isKnownIn(there, answer)
  return [...answer.matchAll(WRITTEN_OUT)].flatMap(({ 0: found, index }) => {
    const words = found.trim().replace(/\s+and$/i, ''),
      most = Math.max(...saidAsWords(words))
    return /^one$/i.test(words) || isKnown(most, IS_MONEY.test(answer.slice(index + found.length))) ? [] : [words]
  })
}
/** Every number in a sentence, in its order, however it's written. */
export const numbersInOrder = (text: string) =>
  [
    ...inOurDigits(text)
      .replaceAll(IN_THREES, '')
      .matchAll(/\d+|[a-z]+/gi),
  ].flatMap(({ 0: its }) => {
    const known = /^\d/.test(its) ? Number(its) : [...saidAsWords(its)][0]
    return known === undefined || /^(?:one|half|quarter|a)$/i.test(its) ? [] : [known]
  })
