// A timer is a length, an alarm is a clock time, a reminder is something to do (rule 53). Kakite keeps all three itself (rule 54), so they begin at once and are the same on every device.
import { z } from 'zod'
import { Every, nextAfter } from '../kept/every.ts'
import { MOST_NAME, newThing } from '../kept/thing.ts'
import type { At, Deed } from './deed.ts'

export const LONGEST_TIMER_MS = 24 * 3_600_000
const name = z.string().trim().max(MOST_NAME).optional(),
  /** One moment, or the same hour again and again. */ at = z.union([z.iso.datetime({ offset: true }), Every])
type When = z.infer<typeof at>
/** When it comes, or comes first. */
export const comes = (its: When, { now, zone }: At) =>
  typeof its === 'string'
    ? { at: new Date(its).toISOString(), zone }
    : { at: new Date(nextAfter(its, now, zone)).toISOString(), zone, every: its }
const CALLED = '[(for|called|named) [the|my] {name:words}]'

export const newTimer = (ms: number, called: string, now = Date.now()) =>
  newThing('timer', called, { ends: new Date(now + ms).toISOString(), long: ms })

export const TIME = {
  timer: {
    by: 'kept',
    says: 'Set a timer',
    tells: 'Start a timer. "seconds" is from now, a day at the most. "name": what it’s for, when they said it.',
    takes: z.strictObject({
      seconds: z
        .number()
        .positive()
        .max(LONGEST_TIMER_MS / 1_000),
      name,
    }),
    said: [
      {
        words: [
          `(set|start|make|give me|put on) [me] [a|the] timer (for|of|in) {seconds:long} ${CALLED}`,
          `(set|start|make|give me) [a|an] {seconds:long} timer ${CALLED}`,
          '(set|start|make) [a|the] timer (called|named) [the] {name:words} for {seconds:long}',
          '(set|start|make) [a|the] {name:words} timer for {seconds:long}',
        ],
      },
      { words: [`[a|an] {seconds:long} timer ${CALLED}`, `timer [for] {seconds:long} ${CALLED}`], noVerb: true },
    ],
    makes: ({ seconds, name: called = '' }: { seconds: number; name?: string }, { now }: At) =>
      newTimer(Math.round(seconds * 1_000), called, now),
  },
  alarm: {
    by: 'kept',
    says: 'Set an alarm',
    tells:
      'Set an alarm for a moment. "at": that moment, as an ISO time with its zone. "name": what it’s for, when they said it.',
    takes: z.strictObject({ at, name }),
    said: [
      {
        words: [
          `(set|make|give me|put on|put) [me] (an|the|my) alarm [for|at] {at:alarm} ${CALLED}`,
          '(set|make) [an] alarm [for|at] {at:alarm}',
          `(set|make) [a|an|the|my] {at:alarm} alarm ${CALLED}`,
          'wake me [up] {at:alarm}',
          '{at:alarm} wake me [up]',
        ],
      },
      { words: ['alarm [for|at] {at:alarm}'], noVerb: true },
    ],
    makes: ({ at: when, name: called = '' }: { at: When; name?: string }, here: At) =>
      newThing('alarm', called, comes(when, here)),
  },
  reminder: {
    by: 'kept',
    says: 'Remind you',
    tells:
      'Remind them of something they have to do. "what": the thing itself, as they would read it: "Call Mum". "at": the moment, as an ISO time with its zone.',
    takes: z.strictObject({ what: z.string().trim().min(1).max(MOST_NAME), at }),
    said: [
      {
        words: [
          'remind me {at:reminder} (to|about|that|of) {what:words}',
          'remind me (to|about|that|of) {what:words} {at:reminder}',
          '{at:reminder} remind me (to|about|that|of) {what:words}',
          '(set|make) [me] a reminder [for] {at:reminder} (to|about|for|that) {what:words}',
          '(set|make) [me] a reminder (to|about|for|that) {what:words} {at:reminder}',
        ],
      },
    ],
    makes: ({ what, at: when }: { what: string; at: When }, here: At) => newThing('reminder', what, comes(when, here)),
  },
} as const satisfies Record<string, Deed>
export type OverTime = keyof typeof TIME
