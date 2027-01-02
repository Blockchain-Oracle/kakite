// A letter about the rent, an article: one long text in what they've just opened, that somebody could sign to them. Firefox finds a page worth reading in the same way: whole paragraphs count, and everything short round them doesn't.
import type { Piece } from '../../asking/seeing.ts'
import { MOST_TO_WRITE } from '../../asking/writing.ts'
import { withoutCodes } from '../../inbox/codes.ts'
import { givesSecret } from '../../memory/never.ts'
import type { Spot } from './a-date.ts'
import type { Message, Part } from './written.ts'

/** `spots`: where the line goes that shows what it's about. `reads`: all of it, paragraph by paragraph. */
export type LongText = { title: string; words: string; spots: Spot[]; reads: Spot[] }

/** A guess. A letter about somebody's rent has 96, and that's the kind you'd want signed. */
const LONG = 90,
  /** From here on it's a paragraph, and no button, name or line of a list. */ PARAGRAPH = 7,
  /** Paragraphs with more than this between them are two things: a list of search results, or a letter and the next one. */ APART = 3,
  LONGEST_TITLE = 120
const wordsIn = (words: string) => words.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu)?.length ?? 0
/** "Hello," and the name at the end belong to it. */
const A_GREETING = /^\p{L}[^.?!]{0,40},$/u

const sumOf = (run: readonly Part[]) => run.reduce((sum, { words }) => sum + wordsIn(words), 0)
function longestRun(parts: readonly Part[]): Part[] {
  const runs: Part[][] = []
  let last: Part | undefined
  for (const part of parts) {
    if (wordsIn(part.words) < PARAGRAPH) continue
    if (last && part.piece - last.piece <= APART + 1) runs.at(-1)!.push(part)
    else runs.push([part])
    last = part
  }
  return runs.toSorted((a, b) => sumOf(b) - sumOf(a)).find((run) => sumOf(run) >= LONG) ?? []
}

/** What a window is called, without the name of the app behind it. */
const calledIn = (title: string | undefined) => title?.split(/\s[-–—|·]\s/)[0]?.trim()

export function longTextIn(
  messages: readonly Message[],
  { title, pieces, isCut }: { title?: string | undefined; pieces: readonly Piece[]; isCut?: boolean | undefined },
): LongText | undefined {
  // The newest one that's long. In a chat that's seldom any.
  for (const { parts, about } of messages.toReversed()) {
    const run = longestRun(parts)
    if (!run.length) continue
    const first = parts.indexOf(run[0]!),
      last = parts.indexOf(run.at(-1)!),
      greets = first > 0 && A_GREETING.test(parts[first - 1]!.words),
      // Under a letter somebody signs. Under an article there's the next headline.
      ends = greets
        ? parts.slice(last + 1, last + 3).filter(({ piece }, i) => piece === run.at(-1)!.piece + i + 1)
        : [],
      whole = [...parts.slice(greets ? first - 1 : first, last + 1), ...ends],
      words = whole.map((one) => one.words).join('\n\n'),
      // What stands over it, and not over something further down.
      over = about && about.piece < run[0]!.piece ? about : undefined,
      name = over?.words ?? calledIn(title)
    if (!name || !whole.some(({ isSeen }) => isSeen) || words.length > MOST_TO_WRITE) return undefined
    // It goes on, and nobody knows for how long.
    if (isCut && !pieces.slice(whole.at(-1)!.piece + 1).some((one) => one.words.trim())) return undefined
    if (givesSecret(words) || withoutCodes(words) !== words) return undefined
    return {
      title: name.slice(0, LONGEST_TITLE),
      words,
      spots: over ? [{ piece: over.piece }] : [],
      reads: whole.map((one) => ({ piece: one.piece, words: one.words })),
    }
  }
  return undefined
}
