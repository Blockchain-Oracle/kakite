// What it remembers: short lines on the person's own device. Our server sees only the few that go with a question, and keeps none.
import * as z from 'zod/mini'
import { talkLines } from '../calls/contract'
import { LONGEST_LINE, MOST_FROM_CALL, MOST_LINES_BACK, MOST_LINES_SENT } from '../constants/memory'
import { MOST_THINGS } from '../constants/mind'
import { front } from '../front/contract'

export const LINE_KINDS = [
  /** Something that happened: "Sam asked to move Thursday to Friday. You said 4." */
  'moment',
  /** Who somebody is: "Sam is your manager." */
  'person',
  /** Something somebody said they'd do. */
  'promise',
  /** Something that happens on a day. */
  'date',
  /** Anything else worth knowing: "Dana doesn't eat meat." */
  'fact',
  /** How they write to somebody: "Short, no greeting." */
  'manner',
] as const
export type LineKind = (typeof LINE_KINDS)[number]
export type Side = 'you' | 'them'
const side = z.enum(['you', 'them'])

const id = z.string().check(z.minLength(1), z.maxLength(80))
const text = z.string().check(z.minLength(1), z.maxLength(LONGEST_LINE))
const who = z.array(z.string().check(z.maxLength(80))).check(z.maxLength(6))
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))
const time = z.string().check(z.regex(/^([01]\d|2[0-3]):[0-5]\d$/))

export type Line = {
  id: string
  kind: LineKind
  /** Seen from the person's side: "You", and everyone else by name. */
  text: string
  who: readonly string[]
  /** Whose words it rests on. What somebody else wrote is only what they said. */
  said: Side
  /** When it was kept. */
  at: number
  /** The sentence, letter or call it came from. When that goes, this goes too. */
  from: string
  /** The app it was in. */
  where?: string
  /** It isn't kept at all: it was read there just now, for one question. */
  in?: 'calendar' | 'mail'
  /** Whose promise it is. */
  by?: Side
  day?: string
  time?: string
  /** When a promise was kept. */
  done?: number
  /** It came out of a call. */
  isCall?: boolean
  /** They wrote it themselves, so nothing that's worked out later takes its place. */
  isTheirs?: boolean
}

/** A line on its way to be used in an answer. */
export const sentLine = z.object({
  id,
  kind: z.enum(LINE_KINDS),
  text,
  who,
  said: side,
  /** The day it was kept. */
  on: day,
  by: z.optional(side),
  day: z.optional(day),
  time: z.optional(time),
  isDone: z.optional(z.boolean()),
  in: z.optional(z.enum(['calendar', 'mail'])),
})
export type SentLine = z.infer<typeof sentLine>

/** A whole form can have been filled in. */
export const LONGEST_DID = 5_000

/** What the mind is given to remember by. An empty list says there was nothing, which is an answer too. */
export const remembered = z.object({
  lines: z.array(sentLine).check(z.maxLength(2 * MOST_LINES_BACK)),
  /** It has looked as far back as it can. */
  isLast: z.optional(z.boolean()),
  /** Every event of these days is in the lines. */
  calendar: z.optional(z.object({ from: day, to: day })),
  /** Every message from a person that they haven't answered is in the lines. */
  mail: z.optional(z.literal(true)),
})
export type Remembered = z.infer<typeof remembered>

export const keepRequest = z.object({
  /** What they sent in the end. Nothing when they only read something. */
  said: z.optional(z.string().check(z.maxLength(5_000))),
  /** What was proposed, when they changed it by hand. How they like to write shows in the difference. */
  proposed: z.optional(z.string().check(z.maxLength(5_000))),
  /** What was done, in words. */
  did: z.optional(z.string().check(z.maxLength(LONGEST_DID))),
  front: z.optional(front),
  /** A whole call or conversation, once it's over. */
  talk: z.optional(
    z.object({
      lines: talkLines,
      /** As their calendar called it. */
      title: z.optional(z.string().check(z.maxLength(300))),
      /** Who was in it, as far as anyone knows. */
      who,
    }),
  ),
  /** What it knows about this already, so nothing is kept twice. */
  known: z.array(sentLine).check(z.maxLength(MOST_LINES_SENT)),
  now: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)),
})
export type KeepRequest = z.infer<typeof keepRequest>

const newLine = z.object({
  kind: z.enum(LINE_KINDS),
  text,
  who,
  said: side,
  by: z.optional(side),
  day: z.optional(day),
  time: z.optional(time),
  /** The older line this takes the place of. */
  replaces: z.optional(id),
})
export type NewLine = z.infer<typeof newLine>

export const toKeep = z.object({
  lines: z.array(newLine).check(z.maxLength(MOST_FROM_CALL + 1)),
  /** Promises that are kept now. */
  finished: z.array(id).check(z.maxLength(MOST_THINGS)),
})
export type ToKeep = z.infer<typeof toKeep>
