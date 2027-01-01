// What lies in their Gmail that evening, for “Check my Gmail.”
import type { Fault } from '@kakite/core/faults'
import type { Inbox, Thread } from '@kakite/core/inbox/thread'
import { ago, app, type Facts } from './facts.ts'

const GMAIL = app('Gmail', 'gmail')
const wrote = (name: string, about: string, words: string, minutes: number, more: Partial<Thread> = {}): Thread => ({
  id: name,
  at: GMAIL.id,
  app: 'gmail',
  about,
  said: [
    {
      id: `${name}-1`,
      by: { name, address: `${name.split(' ')[0]!.toLowerCase()}@example.com` },
      at: ago(minutes),
      words,
    },
  ],
  isNew: true,
  ...more,
})
export const MAYA = wrote('Maya Cole', 'The new pictures', 'They’re done. When do you have time?', 17),
  TOLA = wrote('Tola Ade', 'Saturday', 'Are you coming on Saturday? I’m cooking for everybody.', 60 * 8, { others: 3 }),
  SAM = wrote('Sam Bello', 'The notes from Monday', 'Here are the notes. Can you look at the second page?', 60 * 27),
  LONG = wrote(
    'Maya Cole',
    'The new pictures',
    Array.from({ length: 9 }, (_, i) => `Picture ${i + 1} is done, and I like the light in it.`).join('\n\n'),
    17,
  )

const LOOKS_MS = 1_300
/** How that place answers. It takes as long as the real one. */
export const inbox = (answer: () => Inbox | Fault, more: Partial<Facts> = {}): Partial<Facts> => ({
  apps: [GMAIL],
  ...more,
  server: {
    'POST /api/apps/inbox': async ({ do: what }: { do: string }) => {
      if (what === 'read') return { threads: [] }
      await new Promise((next) => {
        setTimeout(next, LOOKS_MS)
      })
      return answer()
    },
  },
})
export const has = (...threads: Thread[]) => inbox(() => ({ threads }))
