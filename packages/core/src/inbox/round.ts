// "Dinner at mine? Which evening can you come?" went to Daniel, Maya and Sam, each on their own. It's one question, and it's over when everybody has answered: who has, when it's told, and how long it lies there.
// Only that somebody answered is kept, and when. What they wrote is read from their app when it's looked at: context/research/letters-that-wait.md.
import type { Card } from '../cards/card.ts'
import { calledOn } from '../cards/says.ts'
import type { Message } from './thread.ts'

type Its = Pick<Card, 'id' | 'group' | 'to' | 'words' | 'stands' | 'madeAt' | 'stoodAt' | 'awaits'>
export type Round<One extends Its = Card> = {
  id: string
  words: string
  /** Everybody it went to, in the order they stood there. */ asked: One[]
}
const MINUTE_MS = 60_000,
  /** As long as somebody has just been asked, or has just answered, it stands beside the notch. In between it can be days, and then it only lies on Home. */
  IS_NEW_MS = 10 * MINUTE_MS,
  /** Everybody has answered, and they know. Then it lies there for the rest of the day, if they want to read it again. */
  LIES_MS = 24 * 60 * MINUTE_MS

const same = (words: string) => words.trim().replace(/\s+/g, ' ')
/** The newest first. Somebody it couldn't be sent to isn't waited for. */
export function roundsIn<One extends Its>(cards: readonly One[]): Round<One>[] {
  const all = cards.filter(({ group, stands, awaits }) => group && stands === 'sent' && awaits?.many && !awaits.over),
    rounds = [...Map.groupBy(all, ({ group, words }) => `${group} ${same(words)}`).values()].flatMap((its) => {
      const asked = its.toSorted((a, b) => a.madeAt.localeCompare(b.madeAt) || a.id.localeCompare(b.id))
      return asked.length > 1 ? [{ id: asked[0]!.id, words: asked[0]!.words, asked }] : []
    })
  return rounds.toSorted((a, b) => wentAt(b) - wentAt(a))
}
const wentAt = ({ asked }: Round<Its>) => Math.max(...asked.map(({ stoodAt }) => Date.parse(stoodAt)))
export const hasAnswered = ({ awaits }: Pick<Its, 'awaits'>) => awaits?.came !== undefined
const cameAt = ({ asked }: Round<Its>) => asked.flatMap(({ awaits }) => (awaits?.came ? [Date.parse(awaits.came)] : []))
export const isWhole = ({ asked }: Round<Its>) => asked.every(hasAnswered)
/** Everybody has answered, and nobody has told them yet. */
export const isToTell = (round: Round<Its>) => isWhole(round) && !round.asked.every(({ awaits }) => awaits?.seen)
/** It lies where they find it: until everybody has answered, and then for a day. */
export const lies = (round: Round<Its>, now: number) =>
  !isWhole(round) || isToTell(round) || now - Math.max(...cameAt(round)) < LIES_MS
export const isNew = (round: Round<Its>, now: number) =>
  lies(round, now) &&
  (!isWhole(round) || isToTell(round)) &&
  now - Math.max(wentAt(round), ...cameAt(round)) < IS_NEW_MS

/* ---------- in words ---------- */

export const namesIn = ({ asked }: Round<Its>) => asked.map(({ to }) => calledOn(to[0]!))
/** "2 of 3" */
export const countOf = ({ asked }: Round<Its>) => `${asked.filter(hasAnswered).length} of ${asked.length}`

/** What one of them said to it: everything of theirs, until the next thing that's from here. Before that, there may be a second "Can you come?". */
export function answerTo(said: readonly Message[], went: number): Message[] {
  const later = said.filter(({ at, isMachine }) => !isMachine && Date.parse(at) > went),
    from = later.findIndex(({ isMine }) => !isMine),
    until = later.findIndex(({ isMine }, i) => i > from && isMine)
  return from < 0 ? [] : later.slice(from, until < 0 ? undefined : until)
}
