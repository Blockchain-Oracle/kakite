// From what you signed to the English you meant. Our server asks, and hands it back.
import { Fault } from '@kakite/core/faults'
import { MOST_TO_WRITE, WRITTEN_WITHIN_MS, type ToWrite, type Written } from '@kakite/core/writing'
import { ask } from './ask.ts'
import type { Engine } from '../engine/engine.ts'

/** A little longer than the server gives itself, so its own answer comes first. */
const ON_THE_WAY_MS = 5_000

/** What isn't said here is as they like it. */
export async function writeIt(engine: Engine, words: string, how: Omit<ToWrite, 'words'> = {}): Promise<Written> {
  if (words.trim().length > MOST_TO_WRITE) return { is: 'words', words, look: [], left: [] }
  const person = await engine.me.somebody()
  if (!person) throw new Fault('who-is-this')
  return ask<Written>('/api/writing', {
    method: 'POST',
    as: person.id,
    body: { words, ...how },
    within: WRITTEN_WITHIN_MS + ON_THE_WAY_MS,
  })
}
