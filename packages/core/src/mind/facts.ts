// Did an answer written to someone's message keep what was signed, and where did the rest of it come from?
// Checked here, whatever the model says about itself.
import { LONGEST_SAID_ANOTHER_WAY } from '../constants/mind.ts'
import { daysAndNumbersIn, factsChanged, factsIn, isNotWord } from '../signing/compare.ts'

/** "3 no" that became "instead of 3". Both pieces are copied exactly. */
export type SaidAnotherWay = { signed: string; written: string }
type Sources = { signed: string; front?: string; names?: readonly string[]; saidAnotherWay?: readonly SaidAnotherWay[]; /** What came out of the memory. */ remembered?: readonly { id: string; text: string }[] }

/** "Sam's" is about Sam. */
const wordsIn = (text: string) => new Set(text.toLowerCase().replaceAll(/['’]s\b/g, '').match(/[\p{L}\p{N}]+/gu) ?? [])
const isWithin = (piece: string, words: Set<string>) => [...wordsIn(piece)].every((word) => words.has(word))
const hasNot = (piece: string) => piece.split(/\s+/).some(isNotWord)

/** The pieces that hold a signed "no" in other words, if they're really in both texts. */
const provenIn = (written: string, { signed, saidAnotherWay = [] }: Sources) =>
  saidAnotherWay.filter((piece) => {
    const isThere = piece.written.trim() !== '' && piece.written.length <= LONGEST_SAID_ANOTHER_WAY && written.includes(piece.written)
    return isThere && signed.toLowerCase().includes(piece.signed.trim().toLowerCase()) && hasNot(piece.signed)
  })

export type Checked = {
  /** What they signed that isn't in it any more. */
  lost: string[]
  /** What it says that nobody signed and nothing in front of them says. */
  added: string[]
  /** What it took from in front of them. */
  borrowed: string[]
  /** What it took from the memory, and the line it's in. */
  recalled: { fact: string; line: string }[]
  /** Pieces to look at before it's sent. */
  check: string[]
}

export function checkWritten(written: string, sources: Sources): Checked {
  const { signed, front = '', names = [], remembered = [] } = sources
  const { lost, added } = factsChanged(signed, written, front)
  const fromBefore = daysAndNumbersIn(remembered.map(({ text }) => text).join('\n'))
  const proven = provenIn(written, sources)
  const [said, seen, known] = [wordsIn(signed), wordsIn(front), wordsIn(names.join(' '))]
  const notSigned = factsIn(written).filter((fact) => !isNotWord(fact) && !isWithin(fact, said))
  const recalled = notSigned.flatMap((fact) => {
    const line = isWithin(fact, seen) ? undefined : remembered.find(({ text }) => isWithin(fact, wordsIn(text)))
    return line ? [{ fact, line: line.id }] : []
  })
  const isRecalled = (fact: string) => recalled.some((one) => one.fact === fact)
  return {
    lost: proven.length > 0 ? lost.filter((fact) => fact !== 'not') : lost,
    added: added.filter((fact) => !fromBefore.has(fact)),
    borrowed: notSigned.filter((fact) => isWithin(fact, seen)),
    recalled,
    // A name from nowhere may be one of theirs put right. Any other has to be looked at.
    check: [...proven.map((piece) => piece.written), ...notSigned.filter((fact) => !isWithin(fact, seen) && !isRecalled(fact) && !isWithin(fact, known))],
  }
}

const bare = (word: string) => word.replaceAll(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}%]+$/gu, '')
/** "14", "Palm" and "Street" next to each other are one thing to look at: "14 Palm Street". */
export function sideBySide(written: string, facts: readonly string[]) {
  const pieces: string[][] = [[]]
  for (const word of written.split(/\s+/)) {
    if (facts.includes(bare(word))) pieces.at(-1)?.push(word)
    if (!facts.includes(bare(word)) || /[.,;:!?]$/.test(word)) pieces.push([])
  }
  return [...new Set(pieces.filter((piece) => piece.length > 0).map((piece) => bare(piece.join(' '))))]
}
