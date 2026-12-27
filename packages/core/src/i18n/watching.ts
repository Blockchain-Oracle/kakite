// The words around captions for a video. The rest is said as it is for a call, except where a call is named.
import type { Language } from '.'
import type { CallWords } from './calls'
import { en, watched as enWatched } from './en/watching.ts'
import { es, watched as esWatched } from './es/watching.ts'
import { fr, watched as frWatched } from './fr/watching.ts'
import { pt, watched as ptWatched } from './pt/watching.ts'

export type WatchingWords = typeof en
export type Watched = Pick<CallWords, 'title' | 'first' | 'onTop'> & { /** Where the words go. The sound goes where a call's goes. */ goes: string; asking: Partial<CallWords['asking']>; check: Partial<CallWords['quiet']['check']>; fix: string; notes: Partial<CallWords['notes']> }

const words: Record<Language, WatchingWords> = { en, es, fr, pt }
export const watchingWords = (language: Language) => words[language]

const watched: Record<Language, Watched> = { en: enWatched, es: esWatched, fr: frWatched, pt: ptWatched }
/** A call's words, for something that isn't one. */
export function asWatched(call: CallWords, language: Language): CallWords {
  const { title, first, onTop, goes, asking, check, fix, notes } = watched[language]
  const { trouble, quiet, facts } = call
  // Nobody in a video has to be told.
  const list = facts.list.map((fact, i) => (i === 1 ? { ...fact, body: goes } : fact))
  return { ...call, title, first, onTop, facts: { ...facts, list, others: '' }, asking: { ...call.asking, ...asking }, quiet: { ...quiet, check: { ...quiet.check, ...check } }, trouble: { ...trouble, 'no-sound-shared': { ...trouble['no-sound-shared'], fix } }, notes: { ...call.notes, ...notes } }
}
