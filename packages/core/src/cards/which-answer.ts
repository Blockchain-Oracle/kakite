// Which of the offered answers stands on the card. It's still that one once its gap was filled, or left out.
import { gapsIn, leftOut } from './card.ts'

/** So much of it has to be the same, or it could be any other sentence. */
const ENOUGH = 8
function isFrom(one: string, words: string): boolean {
  const gaps = gapsIn({ words: one }),
    [first] = gaps
  if (!first) return false
  if (gaps.some((gap) => leftOut(one, gap) === words)) return true
  const before = one.slice(0, one.indexOf(first)),
    last = gaps.at(-1)!,
    after = one.slice(one.lastIndexOf(last) + last.length)
  return (
    before.length + after.length >= ENOUGH &&
    words.length > before.length + after.length &&
    words.startsWith(before) &&
    words.endsWith(after)
  )
}
/** -1: it's none of them any more. */
export function whichAnswer(words: string | undefined, answers: readonly { words: string }[]): number {
  const same = answers.findIndex((one) => one.words === words)
  return same >= 0 || words === undefined ? same : answers.findIndex((one) => isFrom(one.words, words))
}
