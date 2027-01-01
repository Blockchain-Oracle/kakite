// What lies in their Gmail that evening, for “Check my Gmail.”
import type { Fault } from '@kakite/core/faults'
import type { Inbox, Thread } from '@kakite/core/inbox/thread'
import { CALENDAR, days, type Says } from './days.ts'
import { ago, app, type Facts } from './facts.ts'

export const GMAIL = app('Gmail', 'gmail')
const SLACK = app('Slack', 'slack')
const wrote = (
  name: string,
  about: string | undefined,
  words: string,
  minutes: number,
  more: Partial<Thread> = {},
): Thread => ({
  id: name,
  at: GMAIL.id,
  app: 'gmail',
  ...(about && { about }),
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

/* ---------- who waits for an answer ---------- */

const DAY = 60 * 24,
  IN_SLACK = { at: SLACK.id, app: 'slack' }
export const DANIEL = wrote(
    'Daniel Weber',
    'Saturday',
    'My brother cooks on Saturday at seven. Are you coming?',
    DAY * 2 + 300,
  ),
  /** In Slack nobody writes what it's about. */
  SAM_ASKS = wrote(
    'Sam Bello',
    undefined,
    'Your icons are ready. Is there anything else you need?',
    DAY + 90,
    IN_SLACK,
  ),
  MAYA_ASKS = wrote('Maya Cole', 'Friday', 'Lunch on Friday? Does one o’clock work?', 370)
/** Twelve more, each a little later than the one before. */
export const FIFTEEN = [
  DANIEL,
  SAM_ASKS,
  MAYA_ASKS,
  ...['Tola Ade', 'Ken Mori', 'Lena Fischer', 'Ada Obi', 'Noah Klein', 'Mia Rossi', 'Omar Haddad', 'Ines Costa']
    .concat(['Paul Njoroge', 'Yuki Tan', 'Rosa Diaz', 'Emil Berg'])
    .map((name, i) => wrote(name, 'A question', 'When do you have time for a call?', 360 - i * 10)),
]
/** Their own question, and nobody answered it. */
export const PRIYA = wrote('Priya Nair', 'The pictures', 'Can you send me the new pictures?', DAY * 8)
PRIYA.said = PRIYA.said.map((one) => ({ ...one, isMine: true as const, by: { name: 'Adaeze' }, to: one.by }))

/** What each place answers, for who waits there and for who never answered. */
export const waits = (
  all: readonly Thread[],
  {
    slack,
    day,
    ...more
  }: Partial<Facts> & { slack?: () => Inbox | Fault; /** With a calendar, and what it says. */ day?: Says } = {},
): Partial<Facts> => ({
  apps: [GMAIL, SLACK, ...(day ? [CALENDAR] : [])],
  // In a box in Slack it would be a question to somebody there.
  mac: { here: () => ({ cursor: 'nowhere', app: 'Slack', target: 'Slack' }) },
  ...more,
  server: {
    ...(day && days(day).server),
    'POST /api/apps/inbox': async ({ do: what, at }: { do: string; at: string }) => {
      if (what === 'read') return { threads: [] }
      await new Promise((next) => {
        setTimeout(next, LOOKS_MS)
      })
      return at === SLACK.id && slack ? slack() : { threads: all.filter((one) => one.at === at) }
    },
  },
})
