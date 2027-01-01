// "What do I have tomorrow?", "Am I free tomorrow at four?". It looks into their calendar and says it. Nobody has to think about it.
import { z } from 'zod'
import { Asked } from '../day/asked.ts'
import { CALENDARS } from '../day/event.ts'
import type { Deed } from './deed.ts'

/** Said about where, when they say it at all. */
const IN = '[(in|on) {in:calendar}]',
  MINE = { 'in:calendar': 'my calendar' }
export const DAY = {
  day: {
    by: 'apps',
    byRule: true,
    says: 'Look at your day',
    tells: 'Show them what is in their calendar on one day, whether they are free at a time, or what comes next.',
    takes: z.strictObject({
      /** What's in it, is that time free, or what comes next. */ asks: z.enum(['has', 'free', 'next']),
      when: Asked.optional(),
      /** Their accounts. Or the app they'd have to connect first. */
      in: z.union([z.array(z.uuid()).min(1), z.enum(CALENDARS)]),
    }),
    said: [
      {
        words: [
          `what (do i have|have i got|am i doing|is there|is happening|is going on|is planned) [on] ${IN} [for] {when:when}`,
          `whats (on|happening|going on|planned) ${IN} [for] {when:when}`,
          // The same, the other way round.
          'what (do i have|have i got|is there) [on] {when:when} (in|on) {in:calendar}',
          'whats on {when:when} (in|on) {in:calendar}',
          `whats (in|on) {in:calendar} [for] {when:when}`,
          `what does [my] {when:day} look like`,
          `(whats|hows) [my] {when:day} looking [like]`,
          `how does [my] {when:day} look`,
          `what does my (day|schedule|calendar) look like {when:when}`,
          `(whats|hows) my (day|schedule|calendar) [(like|looking|looking like)] [(on|for)] {when:when}`,
          `(do i have|have i got|is there|got) (anything|something|any plans|plans|a meeting|meetings|any meetings|an appointment|appointments|any appointments) ${IN} [for] {when:when}`,
          `(show me|tell me) (whats on|what i have|what i have on) ${IN} [for] {when:when}`,
          `show me [my] {when:day}`,
          `(check|look at) {in:calendar} for {when:when}`,
        ],
        with: { asks: 'has' },
        fills: MINE,
        noVerb: true,
      },
      {
        words: [
          'whats [on] [in] my (day|schedule|calendar)',
          '(whats|hows) my (day|schedule) (like|look|looking|looking like)',
          'what does my (day|schedule|calendar) look like',
        ],
        with: { asks: 'has' },
        fills: { ...MINE, 'when:when': 'today' },
        noVerb: true,
      },
      {
        words: [
          'am i [still] (free|available) {when:when}',
          'am i [still] (free|available) {when:when} (in|on) {in:calendar}',
          '(am i|will i be) (busy|booked) {when:when}',
          'will i be (free|available) {when:when}',
          '(do i have|have i got|is there) [(any|some|enough)] (time|free time) {when:when}',
          'is {when:when} [still] (free|open|okay|ok) [(for me|in my calendar)]',
          'do i have {when:when} free',
          'when am i free {when:day}',
        ],
        with: { asks: 'free' },
        fills: MINE,
        noVerb: true,
      },
      {
        // "Right now" is taken off every order before it's read.
        words: ['am i [still] (free|available|busy)', 'do i have (time|free time)'],
        with: { asks: 'free' },
        fills: { ...MINE, 'when:when': 'now' },
        noVerb: true,
      },
      {
        words: [
          'whats [coming up] next [in my calendar]',
          '(whats|when is|whens|who is|whos) my next (meeting|appointment|event|thing|call)',
          'what do i have (next|coming up)',
          'whats coming up [in my calendar]',
          'what comes next [in my calendar]',
        ],
        with: { asks: 'next' },
        fills: MINE,
        noVerb: true,
      },
    ],
  },
} as const satisfies Record<string, Deed>
