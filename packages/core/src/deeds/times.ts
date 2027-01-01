// "When can I have lunch with Maya next week?". It looks into their calendar, and what it finds can be asked of whoever it's about. Nobody has to think about it.
import { z } from 'zod'
import { CALENDARS } from '../day/event.ts'
import { Range, SOON } from '../day/range.ts'
import type { Deed } from './deed.ts'

const ALWAYS = { 'when:days': SOON, 'in:calendar': 'my calendar' },
  WITH = '(with|and) {who:who}',
  /** How they ask for it when they don't say "when can I". */
  A_TIME = [
    '(when am i|when will i be) (free|available)',
    '(when do i have|do i have|is there) [(a|any|some)] [(good|free)] (time|day|date|evening)',
    '(find|look for|suggest|pick) [(me|us)] [(a|some|any)] [(good|free)] (time|times|day|days|date|slot)',
  ]
/** Each with the days at the end, in the middle, or not at all. */
const said = (words: string[]) => words.flatMap((one) => [`${one} [{when:days}]`])
/** One person, and what the two do with each other. */
const withThem = (what: string, ways: string) => ({
  words: said([
    `when (can|could|should|shall) (i|we) ${ways} {who:who}`,
    ...A_TIME.map((one) => `${one} to ${ways} {who:who}`),
  ]),
  with: { what },
  fills: ALWAYS,
  noVerb: true as const,
})
export const TIMES = {
  times: {
    by: 'apps',
    byRule: true,
    says: 'Find a time',
    tells: 'Look for up to three times when they are free to do something with one person they know.',
    takes: z.strictObject({
      /** "we have lunch": what's asked is "Can we have lunch?" */ what: z.string().min(1).max(80),
      /** Our own id for whoever it's with. */ who: z.uuid(),
      when: Range,
      /** Their accounts. Or the app they'd have to connect first. */
      in: z.union([z.array(z.uuid()).min(1), z.enum(CALENDARS)]),
    }),
    said: [
      {
        words: [
          ...said([
            `when (can|could|should|shall) (i|we) {what:doing} ${WITH}`,
            `when (can|could|should|shall) {who:who} and i {what:doing}`,
            ...A_TIME.map((one) => `${one} to {what:doing} ${WITH}`),
            ...A_TIME.map((one) => `${one} for {what:thing} ${WITH}`),
          ]),
          // The days said before who it's with.
          `when (can|could|should|shall) (i|we) {what:doing} {when:days} ${WITH}`,
        ],
        fills: ALWAYS,
        noVerb: true,
      },
      withThem('we meet', '(meet|see|meet up with|visit with)'),
      withThem('we talk', '(talk to|speak to)'),
      withThem('I call you', '(call|phone|ring|video call)'),
      withThem('I visit you', '(visit|come to|come over to|drop by)'),
    ],
  },
} as const satisfies Record<string, Deed>
