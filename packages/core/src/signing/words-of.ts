// A text taken apart, word by word: which of them are names, days, times, numbers or a "not". Everything that compares two texts stands on this.

export const NUMBERS = [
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
]
const NOT = new Set([
  'not',
  'no',
  'never',
  'none',
  'nobody',
  'nothing',
  'nowhere',
  'neither',
  'without',
  'cannot',
  'unable',
])
export const listOf = (words: string) => new Set(words.split(' '))
const WHEN = listOf(
  'monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday tonight morning afternoon evening noon midnight am pm january february march april may june july august september october november december',
)
export type Word = {
  shown: string
  plain: string
  fact: boolean
  name: boolean
  /** The first word of a sentence, whose capital says nothing. */ first: boolean
}

const plainOf = (shown: string) => {
  const low = shown
    .toLowerCase()
    .replaceAll('’', "'")
    .replaceAll(/^[^a-z0-9$]+|[^a-z0-9%]+$/g, '')
  if (low.endsWith("n't") || low === 'cant') return 'not'
  const bare = low
    .replace(/'(?:s|ll|m|re|ve|d)$/, '')
    .replaceAll(/[^a-z0-9:.%$]/g, '')
    .replaceAll(/(?<!\d)\.|\.(?!\d)/g, '')
  const number = NUMBERS.indexOf(bare)
  if (number >= 0) return String(number)
  return NOT.has(bare) ? 'not' : bare
}

/** "In May" is a month. "You may bring one guest" isn't. */
const BEFORE_A_MONTH = listOf('in of by until till since last next')
const isMonth = (shown: string, before: string, after: string, isFirst: boolean) =>
  (shown.startsWith('May') && !isFirst) ||
  BEFORE_A_MONTH.has(before.toLowerCase()) ||
  /\d/.test(before) ||
  /^\d/.test(after)

export function wordsOf(text: string): Word[] {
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
      const isName =
        /^\p{Lu}\p{L}+/u.test(shown) &&
        !startsSentence &&
        !/^(?:the|an?|your|our|my|we|you|it|this|that|these|if|and|or|please|to|for|from|there|sir|madam)$/.test(plain)
      return {
        shown: shown.replaceAll(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}%]+$/gu, ''),
        plain,
        fact:
          plain === 'not' ||
          /\d/.test(plain) ||
          (WHEN.has(plain) &&
            !isGreeting &&
            (plain !== 'may' || isMonth(shown, before, all[i + 1] ?? '', startsSentence))) ||
          isName,
        name: isName && !WHEN.has(plain) && !NOT.has(plain),
        first: startsSentence,
      }
    })
    .filter(({ plain }) => plain)
}

/** Numbers said in words that no short list can add up. */
export const SAID_IN_WORDS =
  /\b(?:thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen|half|quarter|third|first|second|once|twice|both|couple|pair|o['’]?clock)\b/i

/** The "1." in front of a line is its place in a list. */
export const PLACE_IN_LIST = /^[^\S\n]*(?:\d+[.)]|[-•*])[^\S\n]+/gm
/** 8:00 is 8, and $450.00 is $450. */
export const ONLY_ZEROS = /(?<=\d)[:.]00(?!\d)/g

/** What a message written from a sentence left out of it, and what it says that nobody did. Days, numbers and "not". */
export type Changed = { lost: string[]; added: string[] }
