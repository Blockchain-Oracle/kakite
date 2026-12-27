// Which words are new, and which went, so nobody has to compare two texts by eye.
import { factsChanged } from '../signing/compare.ts'

/** A stretch of the text as it's written, spaces and line breaks included. */
export type Part = { text: string; isChanged: boolean }
type Word = { shown: string; plain: string }

const wordsOf = (text: string): Word[] => (text.match(/\s*\S+/g) ?? []).map((shown) => ({ shown, plain: shown.toLowerCase().replaceAll('’', "'").replaceAll(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || shown.trim() }))

/** With more than this share of it new, marking the new words would colour the whole text and say nothing. */
const TOO_MUCH = 0.6

/** Neighbours of the same kind become one stretch, so a new phrase is marked once and not word by word. */
function joined(words: Word[], isKept: boolean[]): Part[] {
  const parts: Part[] = []
  words.forEach(({ shown }, i) => {
    const isChanged = !isKept[i]
    const last = parts.at(-1)
    if (last?.isChanged === isChanged) last.text += shown
    else {
      // The space before a mark stays outside it.
      const space = shown.match(/^\s*/)?.[0] ?? ''
      if (last && space) {
        if (last.isChanged) parts.push({ text: space, isChanged: false })
        else last.text += space
      }
      const next = parts.at(-1)
      const bare = last ? shown.slice(space.length) : shown
      if (next && next.isChanged === isChanged) next.text += bare
      else parts.push({ text: bare, isChanged })
    }
  })
  return parts
}

/** The longest run of words both texts have, in the same order. Everything else changed. A comma or a capital alone doesn't count. */
export function partsOf(from: string, to: string): { before: Part[]; after: Part[]; isAllNew: boolean } {
  const [a, b] = [wordsOf(from), wordsOf(to)]
  const wide = b.length + 1
  const shared = new Uint16Array((a.length + 1) * wide)
  const at = (i: number, j: number) => shared[i * wide + j] ?? 0
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) shared[i * wide + j] = a[i]?.plain === b[j]?.plain ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1))

  const [keptInA, keptInB] = [a.map(() => false), b.map(() => false)]
  for (let i = 0, j = 0; i < a.length && j < b.length; )
    if (a[i]?.plain === b[j]?.plain) keptInA[i++] = keptInB[j++] = true
    else if (at(i + 1, j) >= at(i, j + 1)) i++
    else j++

  const isAllNew = b.length > 0 && keptInB.filter((isKept) => !isKept).length / b.length > TOO_MUCH
  return { before: joined(a, keptInA), after: joined(b, keptInB), isAllNew }
}

/**
 * The days, numbers and "not"s that went or came. One they asked for by name isn't news.
 * A "not" always is: in "say Friday, not Thursday" it's about the change, and says nothing about the text.
 */
export function factsMoved(from: string, to: string, asked = '') {
  const named = asked.replaceAll(/\b(?:not|no|never|cannot)\b|\b\w+n['’]t\b/gi, ' ')
  const theirs = factsChanged(named, '').lost
  const { lost, added } = factsChanged(from, to, named)
  return { lost: lost.filter((fact) => !theirs.includes(fact)), added }
}
