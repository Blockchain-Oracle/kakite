// Did the answers for a form keep what was signed, and where did the rest come from? Every box is checked by itself,
// because each one stands alone on the page. A form changes how a day or a phone number is written, so that's undone first.
import { daysAndNumbersIn } from '../signing/compare.ts'
import { checkWritten } from './facts.ts'

type Answer = { label: string; text: string }
type Sources = { signed: string; front?: string; names?: readonly string[]; remembered?: readonly { id: string; text: string }[]; /** Their own clock, such as 2026-12-26T15:40. */ now: string }

const DAY_MS = 86_400_000
/** "Monday" is one of the next days. Further off they'd say the date. */
const NEAR_DAYS = 14
const YEAR_DAYS = 366
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const NEAR: Partial<Record<number, string>> = { [-1]: 'yesterday', 0: 'today', 1: 'tomorrow' }

const DATE = /\b(\d{1,4})([/.-])(\d{1,2})\2(\d{1,4})\b/g
const at = (year: number, month: number, day: number) => {
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : undefined
}

/** 05/04 is April or May. The box says which one it wants, or else it may be either. */
function datesIn(label: string, [first, second, third]: [number, number, number]): Date[] {
  if (first > 31) return [at(first, second, third)].flatMap((date) => date ?? [])
  const year = third < 100 ? 2000 + third : third
  const [dayFirst, monthFirst] = [/d{1,2}\W*m{1,2}/i.test(label), /m{1,2}\W*d{1,2}/i.test(label)]
  return [monthFirst ? undefined : at(year, second, first), dayFirst ? undefined : at(year, first, second)].flatMap((date) => date ?? [])
}

/** Every way somebody may have said that day. */
function waysToSay(date: Date, now: string): string[] {
  const ahead = Math.round((date.getTime() - Date.parse(`${now.slice(0, 10)}T00:00:00Z`)) / DAY_MS)
  const [month, day] = [MONTHS[date.getUTCMonth()] ?? '', date.getUTCDate()]
  return [
    `${month} ${day} ${date.getUTCFullYear()}`,
    ...(ahead >= 0 && ahead < YEAR_DAYS ? [`${month} ${day}`] : []),
    ...(ahead >= 0 && ahead < NEAR_DAYS ? [WEEKDAYS[date.getUTCDay()] ?? ''] : []),
    ...(NEAR[ahead] ? [NEAR[ahead]] : []),
  ]
}

const wordsIn = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
const isWithin = (piece: string, words: ReadonlySet<string>) => [...wordsIn(piece)].every((word) => words.has(word))

/** Days the way they were said, so "05/04/2027" can be compared with "April 5". */
function asSaid({ label, text }: Answer, said: string, now: string) {
  const words = wordsIn(said)
  return text.replaceAll(DATE, (shown, first: string, _: string, second: string, third: string) => {
    const dates = datesIn(label, [Number(first), Number(second), Number(third)])
    return dates.flatMap((date) => waysToSay(date, now)).find((way) => isWithin(way, words)) ?? shown
  })
}

const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
/** A phone number, signed digit by digit or in groups. */
const digitsIn = (text: string) => text.toLowerCase().replaceAll(/\p{L}+/gu, (word) => String(DIGITS.includes(word) ? DIGITS.indexOf(word) : ' ')).replaceAll(/\D/g, '')
const LONG_NUMBER = /\d(?:[\s().+-]*\d){5,}/g
/** Its brackets, spaces and dashes are the form's own. */
const withoutLongNumbers = (text: string, digits: string) => text.replaceAll(LONG_NUMBER, (shown) => (digits.includes(shown.replaceAll(/\D/g, '')) ? '' : shown))

export type CheckedForm = {
  /** Days, numbers and a "not" they signed that are in no box. */
  lost: string[]
  /** For every box: what it says that nobody signed or kept, and the kept line it's from. */
  boxes: { added: string[]; recalled?: string }[]
}

export function checkForm(answers: readonly Answer[], { now, ...sources }: Sources): CheckedForm {
  const { signed, front = '', remembered = [] } = sources
  const kept = remembered.map(({ text }) => text)
  const everything = [signed, front, ...kept].join('\n')
  const said = answers.map((answer) => asSaid(answer, everything, now))
  const [signedWords, seenWords] = [wordsIn(signed), wordsIn(`${signed}\n${front}`)]
  const boxes = said.map((text) => {
    const checked = checkWritten(withoutLongNumbers(text, digitsIn(everything)), sources)
    const inOneLine = isWithin(text, seenWords) ? undefined : remembered.find((line) => isWithin(text, wordsIn(line.text)))
    return { added: checked.added, recalled: inOneLine?.id ?? checked.recalled[0]?.line }
  })
  const written = said.join('\n')
  const digits = digitsIn(written)
  const lost = checkWritten(written, sources).lost.filter((fact) => fact === 'not' || !(/^\d+$/.test(fact) && digits.includes(fact)))
  /** The way they'd know it again: "Friday". */
  const shown = (fact: string) => (fact === 'not' ? fact : (signed.match(/[\p{L}\p{N}]+/gu)?.find((word) => word.toLowerCase() === fact) ?? fact))
  return { lost: lost.filter((fact) => fact === 'not' || signedWords.has(fact) || daysAndNumbersIn(signed).has(fact)).map(shown), boxes }
}
