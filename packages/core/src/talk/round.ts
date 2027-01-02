// "Could each of you say your name, starting on my left?" They answer one after the other, so it's known who sits where, and whose voice is whose.
import type { Person, Theirs } from './kinds.ts'

const BEFORE =
    /^(?:(?:hi|hello|hey|yes|yeah|no|ok|okay|so|and|well|um|uh|oh|sure)[,.!]?\s+)*(?:(?:my name(?:’|'|\s*i)s|my name is|i(?:’|')m|i am|this is|it(?:’|')s|call me|the name(?:’|')s)\s+)?/i,
  AFTER = /[\s,.!?]*(?:(?:here|by the way|nice to meet you|good to meet you|thanks|thank you)[\s,.!?]*)*$/i,
  /** "I'm his brother", "I'm fine": words that are no name, even at the start of a sentence. */
  NO_NAME =
    /^(?:a|an|the|his|her|their|my|your|our|not|no|yes|fine|good|ok|okay|sorry|here|there|just|on|in|at|from|with|what|who|how|why|can|could|do|does|is|are|we|you|they|he|she|it|deaf|hearing|sitting|next)$/i,
  MOST_WORDS = 3

/** The name in what somebody said when they were asked for it. Nothing, when it was something else. */
export function nameSaidIn(words: string): string | undefined {
  const [first = ''] = words.trim().split(/[.!?;]\s+(?=\S)/),
    [name = ''] = first.replace(BEFORE, '').replace(AFTER, '').trim().split(','),
    parts = name.split(/\s+/).filter(Boolean)
  if (!parts.length || parts.length > MOST_WORDS || parts.some((one) => NO_NAME.test(one) || /\d/.test(one)))
    return undefined
  return parts.map((one) => one.charAt(0).toLocaleUpperCase() + one.slice(1)).join(' ')
}

export type Seat = {
  name?: string
  /** The voice, once it's known. */ id?: number
  /** They left the table. */ isGone?: true
}
/** Everybody who has said their name, in the order they said it. That's the order they sit in, from the left. */
export function namesSaid(
  lines: readonly Pick<Theirs, 'words' | 'voice' | 'isDraft'>[],
  people: readonly Pick<Person, 'id' | 'name'>[],
): Seat[] {
  const seats: Seat[] = []
  for (const { words, voice, isDraft } of lines) {
    const name = isDraft ? undefined : nameSaidIn(words)
    if (!name) continue
    const id = typeof voice === 'number' ? voice : undefined,
      there = seats.find((one) => (id !== undefined && one.id === id) || one.name === name)
    if (there) Object.assign(there, { name, ...(id !== undefined && { id }) })
    else seats.push({ name, ...(id !== undefined && { id }) })
  }
  return seats.map((one) => ({ ...one, name: people.find(({ id }) => id === one.id)?.name ?? one.name! }))
}
