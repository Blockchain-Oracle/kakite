// What someone wants done, as our server works it out and our two apps show it. Nothing here runs by itself:
// every one of these waits for a press, except finding something out, which changes nothing.
import * as z from 'zod/mini'
import { LONGEST_IN_BOX, LONGEST_LABEL, LONGEST_SHORTCUT_NAME, MOST_BOXES, MOST_MAC_SHORTCUTS } from '../constants/mind'
import { MOST_TO_READ } from '../constants/reading'
import { MAX_TIDY_LENGTH } from '../constants/signing'
import { act } from '../connected/act'

/** 2027-01-01, or nothing when they didn't say. */
const day = z.nullable(z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)))
/** 15:00, in their own time. */
const time = z.nullable(z.string().check(z.regex(/^([01]\d|2[0-3]):[0-5]\d$/)))

export const EVERY = ['day', 'weekday', 'week', 'month', 'year'] as const
export type Every = (typeof EVERY)[number]
const every = z.nullable(z.enum(EVERY))

/** An answer for one box of the form in front of them. */
export const boxAnswer = z.object({
  id: z.string(),
  label: z.string().check(z.maxLength(LONGEST_LABEL)),
  text: z.string().check(z.maxLength(LONGEST_IN_BOX)),
  /** What's in it now, which this would take the place of. */
  old: z.string(),
  /** They choose it themselves: it's a list, a tick or a date picker. */
  isPick: z.boolean(),
  /** They didn't sign it. It's in this line of what they kept. */
  recalled: z.optional(z.string()),
})
export type BoxAnswer = z.infer<typeof boxAnswer>

/** "what" follows "Remind you": "to call the bank", "about the meeting". */
export const reminder = z.object({ kind: z.literal('reminder'), what: z.string(), day, time, every })

export const plan = z.discriminatedUnion('kind', [
  reminder,
  z.object({ kind: z.literal('event'), what: z.string(), day, time, every, minutes: z.nullable(z.number()), place: z.nullable(z.string()) }),
  /** Something to send. "to" is a name or "my boss", never an address we made up. */
  z.object({ kind: z.literal('message'), to: z.nullable(z.string()), subject: z.string(), text: z.string() }),
  z.object({ kind: z.literal('find'), question: z.string() }),
  z.object({ kind: z.literal('open'), name: z.string(), address: z.string() }),
  /** "Remember that Dana doesn't eat meat." "by" is only for a promise, and says whose it is. */
  z.object({ kind: z.literal('remember'), text: z.string(), who: z.array(z.string()), by: z.nullable(z.enum(['you', 'them'])), day, time }),
  /** The form in front of them, filled in. "empty" is what nothing was said about, "unplaced" what they signed that fits no box. */
  z.object({ kind: z.literal('fill'), boxes: z.array(boxAnswer).check(z.minLength(1), z.maxLength(MOST_BOXES)), empty: z.array(z.string()), unplaced: z.array(z.string()) }),
  /** A shortcut they made on their Mac, by its own name, and what it should be given. */
  z.object({ kind: z.literal('run'), name: z.string(), input: z.nullable(z.string()) }),
  /** Something in one of the apps they connected, whichever it is. */
  act,
  /** Nothing to do after all, or something we don't do: paying, deleting, anything that can't be taken back. */
  z.object({ kind: z.literal('none'), why: z.enum(['message', 'cannot']) }),
])
export type Plan = z.infer<typeof plan>
export type PlanOf<Kind extends Plan['kind']> = Extract<Plan, { kind: Kind }>

/** The shortcuts on their Mac that may be asked for. Only the names leave it. */
export const canRun = z.optional(z.array(z.string().check(z.maxLength(LONGEST_SHORTCUT_NAME))).check(z.maxLength(MOST_MAC_SHORTCUTS)))

/** The letter they're asking about or answering, if there is one. */
const about = z.optional(z.string().check(z.maxLength(MOST_TO_READ)))

export const reminderRequest = z.object({
  text: z.string().check(z.minLength(1), z.maxLength(MAX_TIDY_LENGTH)),
  /** Their own clock, such as 2026-12-26T15:40. */
  now: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)),
})
export type ReminderRequest = z.infer<typeof reminderRequest>

export const findRequest = z.object({ question: z.string().check(z.minLength(1), z.maxLength(MAX_TIDY_LENGTH)), zone: z.string().check(z.maxLength(64)), about })
export type FindRequest = z.infer<typeof findRequest>

/** A page to open, or the name of a live feed, which has none. */
export const source = z.object({ title: z.string(), url: z.optional(z.string()) })
export type Source = z.infer<typeof source>
/** The answer so far, as often as it grows. The pages it came from arrive with the last one. */
export const found = z.object({ text: z.string(), sources: z.optional(z.array(source)) })
export type Found = z.infer<typeof found>
