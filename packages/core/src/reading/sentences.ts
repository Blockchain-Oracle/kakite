// Cuts a letter into sentences she can sign one at a time. The words shown are never changed.
import { EASY_SENTENCE, LONGEST_SENTENCE, SHORTEST_PIECE } from '../constants/reading.ts'

export type Line = {
  /** Exactly as it was written. */
  text: string
  /** What she's asked to sign. Unset for a line with nothing to sign, such as "-----". */
  signed?: string
  /** Begins on a new line in the letter. */
  isNewLine: boolean
  /** Begins after an empty line. */
  isNewPart: boolean
}

const SHORT_FORMS = /(?:^|\s)(?:mr|mrs|ms|dr|prof|st|no|vs|etc|e\.g|i\.e|a\.m|p\.m|approx|dept|apt|ext|[A-Z])\.\s*$/i
const FEW_WORDS = 3
const HAS_WORDS = /[\p{L}\p{N}]/u
const splitter = new Intl.Segmenter('en', { granularity: 'sentence' })

/** "Dr. Bello" is one name, not the end of a sentence. */
function sentencesIn(line: string) {
  const sentences: string[] = []
  for (const { segment } of splitter.segment(line)) {
    const before = sentences.at(-1)
    // Nor is the question mark inside a web address.
    if (before !== undefined && (SHORT_FORMS.test(before) || !/\s$/.test(before) || !HAS_WORDS.test(segment))) sentences[sentences.length - 1] = before + segment
    else sentences.push(segment)
  }
  return sentences
}

/** Where someone reading it aloud would breathe: after a comma that isn't inside a date, or else before "and" or "if". */
const COMMA = /[;:–—,]["”’)]*\s+(?!\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b)/gi
const JOIN = /\s+(?=(?:and|but|or|so|because|which|when|if|unless)\s)/gi

type Place = keyof typeof EASY_SENTENCE

const breathsIn = (sentence: string, kind: RegExp, place: Place) =>
  [...sentence.matchAll(kind)].map(({ index, 0: breath }) => index + breath.length).filter((at) => at >= SHORTEST_PIECE[place] && sentence.length - at >= SHORTEST_PIECE.rest)

/** Cuts a long sentence at its last good breath before `easy`, or at the first one after it. */
function inBreaths(sentence: string, place: Place): string[] {
  const easy = EASY_SENTENCE[place]
  if (sentence.length <= easy) return [sentence]
  const commas = breathsIn(sentence, COMMA, place)
  // Only a really long one is cut without a comma.
  const joins = sentence.length > EASY_SENTENCE.rest ? breathsIn(sentence, JOIN, 'rest') : []
  const early = (at: number) => at <= easy
  const at = commas.findLast(early) ?? joins.findLast(early) ?? [...commas, ...joins].toSorted((a, b) => a - b).find((breath) => breath <= LONGEST_SENTENCE)
  if (at) return [sentence.slice(0, at), ...inBreaths(sentence.slice(at), 'rest')]
  if (sentence.length <= LONGEST_SENTENCE) return [sentence]
  const space = sentence.lastIndexOf(' ', LONGEST_SENTENCE - 1) + 1 || LONGEST_SENTENCE
  return [sentence.slice(0, space), ...inBreaths(sentence.slice(space), 'rest')]
}

/** Nobody wants an address spelled out. It stays on screen, where it can be pressed or copied. */
const toSign = (text: string) => {
  const signed = text
    .replaceAll(/https?:\/\/\S+|www\.\S+/gi, 'the link')
    .replaceAll(/[\w.+-]+@[\w-]+\.[\w.]+/g, 'the email address')
    .replaceAll(/[*_#>|~`•]+/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
  return HAS_WORDS.test(signed) ? signed : undefined
}

/** "Thanks," and "Marta" on two lines are one thing to sign, not two half-second films. */
const goesOn = (before: string, next: string) => !/[.?!:]\s*$/.test(before) && before.trim().split(/\s+/).length <= FEW_WORDS && before.length + next.length < LONGEST_SENTENCE

export function linesOf(letter: string): Line[] {
  const lines: Line[] = []
  let isAfterGap = false
  for (const written of letter.replaceAll('\r', '').split('\n')) {
    if (!written.trim()) {
      isAfterGap = lines.length > 0
      continue
    }
    const parts = sentencesIn(written.trim()).flatMap((sentence, i) => inBreaths(sentence, lines.length === 0 && i === 0 ? 'first' : 'rest'))
    const [before, first] = [lines.at(-1), parts[0]]
    if (before?.signed && first && !isAfterGap && goesOn(before.text, first)) {
      const text = `${before.text}\n${first}`
      lines[lines.length - 1] = { ...before, text, signed: toSign(text) }
      parts.shift()
    }
    lines.push(...parts.map((text, i) => ({ text, signed: toSign(text), isNewLine: i === 0 && parts[0] === first && lines.length > 0, isNewPart: i === 0 && isAfterGap })))
    isAfterGap = false
  }
  return lines
}
