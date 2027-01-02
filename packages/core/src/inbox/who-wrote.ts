// What a thread is for them right now: who wrote last, and what still has to be read.
import type { Message, Thread, Who } from './thread.ts'

export const lastOf = ({ said }: Pick<Thread, 'said'>): Message => said.at(-1)!
/** A person wrote to them, and it's the last that was said there. */
export const isFromSomebody = (thread: Pick<Thread, 'said'>) => {
  const last = lastOf(thread)
  return !last.isMine && !last.isMachine
}
/** All of it since they wrote there last. Some write three short ones instead of a long one. */
export function theirsIn({ said }: Pick<Thread, 'said'>): Message[] {
  const from = said.findLastIndex(({ isMine }) => isMine) + 1
  return said.slice(from).filter(({ isMachine }) => !isMachine)
}
export const wordsIn = (thread: Pick<Thread, 'said'>) =>
  theirsIn(thread)
    .map(({ words }) => words)
    .filter(Boolean)
    .join('\n\n')

/** What lies attached to what they wrote since. */
export const filesIn = (thread: Pick<Thread, 'said'>) => theirsIn(thread).flatMap(({ files }) => files ?? [])

/** Whoever an answer goes to, and where they want it. Under their own words it's whom those went to. */
export const whomIn = ({ isMine, to, by, answerTo }: Message): Who | undefined =>
  isMine ? to : answerTo ? { ...by, address: answerTo } : by

/** What came in from people and wasn't read, the newest first. */
export const newFrom = (all: readonly Thread[]) =>
  all
    .filter((thread) => thread.isNew && isFromSomebody(thread))
    .toSorted((a, b) => Date.parse(lastOf(b).at) - Date.parse(lastOf(a).at))
/** Who it's about: whoever wrote last, or whoever never answered. */
export const whoIn = (thread: Thread) => (whomIn(lastOf(thread)) ?? lastOf(thread).by).name
