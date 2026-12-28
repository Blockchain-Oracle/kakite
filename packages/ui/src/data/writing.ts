// From what you signed to the English you meant. Our server asks, and hands it back.
import { Fault } from '@kakite/core/faults'
import type { Tidy } from '@kakite/core/ways'
import { MOST_TO_WRITE, WRITTEN_WITHIN_MS, type Written } from '@kakite/core/writing'
import type { QueryClient } from '@tanstack/react-query'
import { ask } from './ask.ts'
import { somebody } from './me.ts'

/** A little longer than the server gives itself, so its own answer comes first. */
const ON_THE_WAY_MS = 5_000

/** Without `tidy` it's as much as they like. */
export async function writeIt(client: QueryClient, words: string, tidy?: Tidy): Promise<Written> {
  if (words.trim().length > MOST_TO_WRITE) return { is: 'words', words, look: [], left: [] }
  const person = await somebody(client)
  if (!person) throw new Fault('who-is-this')
  return ask<Written>('/api/writing', { method: 'POST', as: person.id, body: { words, ...(tidy && { tidy }) }, within: WRITTEN_WITHIN_MS + ON_THE_WAY_MS })
}
