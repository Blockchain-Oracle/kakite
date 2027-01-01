// "Note to self: the blue one." It's kept as they said it, and it's for nobody else.
import { z } from 'zod'
import { MOST_WORDS, newNote } from '../kept/thing.ts'
import type { Deed } from './deed.ts'

export const NOTES = {
  note: {
    by: 'kept',
    says: 'Keep a note',
    tells: 'Keep a note for themselves, in their own words. Not for what is true about them or their people.',
    takes: z.strictObject({ words: z.string().trim().min(1).max(MOST_WORDS) }),
    said: [
      {
        words: [
          '(make|write|take|add|keep) [me] a note (to self|to myself|that|saying)(:|,|) {words:text}',
          '(make|write|take|add|keep) [me] a note(:|,) {words:text}',
        ],
      },
      { words: ['[a] note to (self|myself)(:|,|) {words:text}'], noVerb: true },
    ],
    makes: ({ words }: { words: string }) => newNote(words),
  },
} as const satisfies Record<string, Deed>
