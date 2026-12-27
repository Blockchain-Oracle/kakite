// Splits a sentence into plain and marked pieces, so a screen can show what to look at.
import { factsIn } from './compare'

export type Piece = { text: string; marked: boolean }

/** Marks every place any of `words` stands in `text`. */
export function markText(text: string, words: string[]): Piece[] {
  const spans: { from: number; to: number }[] = []
  // The longest first, so "Saturday morning" isn't cut up by "Saturday".
  for (const wanted of words.toSorted((a, b) => b.length - a.length))
    for (const from of placesOf(text, wanted)) {
      const to = from + wanted.length
      if (spans.every((span) => to <= span.from || from >= span.to)) spans.push({ from, to })
    }

  const pieces: Piece[] = []
  let at = 0
  for (const { from, to } of spans.toSorted((a, b) => a.from - b.from)) {
    if (from > at) pieces.push({ text: text.slice(at, from), marked: false })
    pieces.push({ text: text.slice(from, to), marked: true })
    at = to
  }
  if (at < text.length) pieces.push({ text: text.slice(at), marked: false })
  return pieces
}

/** Names, days, times, numbers and "not": what a misread changes most. Found by rule, so they're always marked. */
export const markFacts = (text: string, alsoLookAt: string[] = []) => markText(text, [...factsIn(text), ...alsoLookAt])

/** "9" must not match inside "19". */
function placesOf(text: string, words: string) {
  const places: number[] = []
  if (!words.trim()) return places
  const isLetter = (at: number) => /[\p{L}\p{N}]/u.test(text[at] ?? '')
  // The "1." in front of a line only counts the lines.
  const isLineNumber = (at: number) => (at === 0 || text[at - 1] === '\n') && /^\d+\. /.test(text.slice(at, at + 5))
  for (let from = text.indexOf(words); from >= 0; from = text.indexOf(words, from + 1))
    if (!isLetter(from - 1) && !isLetter(from + words.length) && !isLineNumber(from)) places.push(from)
  return places
}
