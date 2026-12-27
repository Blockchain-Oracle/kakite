// What's waiting for someone in the apps they connected: messages from people, and what's planned.
// The device reads them. Our server sees the few it's asked about, says who needs an answer, and keeps nothing.
import * as z from 'zod/mini'
import { LONGEST_LETTER, MOST_LETTERS } from '../constants/waiting.ts'

const now = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/))
const id = z.string().check(z.minLength(1), z.maxLength(200))

/** The apps on a device it may look in, once they say so. */
export type App = 'calendar' | 'mail'

/** One message from a person, without what it answers. */
export type Letter = { id: string; from: string; subject: string; text: string; /** When it came. */ at: number }

const sentLetter = z.object({
  id,
  from: z.string().check(z.minLength(1), z.maxLength(120)),
  subject: z.string().check(z.maxLength(300)),
  text: z.string().check(z.maxLength(LONGEST_LETTER)),
  /** Their own clock, when it came. */
  on: now,
})
export const waitingRequest = z.object({ letters: z.array(sentLetter).check(z.minLength(1), z.maxLength(MOST_LETTERS)), now })
export type WaitingRequest = z.infer<typeof waitingRequest>

export const sorted = z.object({
  letters: z.array(
    z.object({
      id,
      /** What to call them: "Sam", "Acme Dental". */
      who: z.string(),
      /** "Sam wants to move Thursday to Friday at 3." */
      says: z.string(),
      /** "Sam needs a yes or no." Null when nobody is waiting for anything. */
      wants: z.nullable(z.string()),
    }),
  ),
})
export type Sorted = z.infer<typeof sorted>

/** One that's shown. Its text isn't kept: when they answer it, it's read again. */
export type WaitingLetter = Sorted['letters'][number] & { at: number }

/** One thing in their calendar, on one day. */
export type Planned = {
  id: string
  title: string
  day: string
  /** Neither when it takes the whole day. */
  time?: string
  until?: string
  place?: string
  /** Holidays, birthdays, a team's games: there to know, not something they said yes to. */
  isOthers: boolean
}
