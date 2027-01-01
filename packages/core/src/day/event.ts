// What stands in somebody's calendar, whichever app it's in. Each app's answer becomes this, and every rule about it is only written once.
import { z } from 'zod'
import type { Who } from '../inbox/thread.ts'

/** What a rule can look into without an AI. Our server has a reader for each of them. */
export const CALENDARS = ['googlecalendar', 'outlook'] as const
export type CalendarApp = (typeof CALENDARS)[number]
export const isCalendar = (app: string): app is CalendarApp => (CALENDARS as readonly string[]).includes(app)

export type Event = {
  /** What that app calls it. */ id: string
  /** Which of their connected apps, by our own id for it. */ at: string
  app: string
  /** Which calendar there. */ inside?: string
  /** Somebody can have a thing without a name. */ title?: string
  /** A moment, or "2027-01-02" for a whole day. A whole day ends on the morning after. */ start: string
  end: string
  where?: string
  /** Everybody else in it. */ who?: Who[]
  /** Whoever asked them to come. Nobody, when it's their own. */ from?: Who
  /** Since when it's there. */ askedAt?: string
  /** They haven't said they'll come, or said maybe. What they said no to never comes here. */ says?: 'waits' | 'maybe'
  /** They marked it so that others can still ask for that time. */ isFree?: true
  /** It's only on that day, and nobody has it: a holiday, a birthday. */ isPublic?: true
  /** From a calendar with a name of its own, like the football club's. */ calendar?: string
  /** It comes again and again. What all of them have in common. */ series?: string
  /** They may move it. */ isTheirs?: true
}

/** Two calendars can have the same one. */
export const keyOf = ({ at, inside, id }: Pick<Event, 'at' | 'inside' | 'id'>) => `${at} ${inside ?? ''} ${id}`

const DAY_MS = 86_400_000,
  /** A month, over the change of a clock. */ MOST_MS = 32 * DAY_MS
export const ToDays = z
  .strictObject({ at: z.uuid(), from: z.iso.datetime(), until: z.iso.datetime() })
  .refine(({ from, until }) => {
    const span = Date.parse(until) - Date.parse(from)
    return span > 0 && span <= MOST_MS
  })
export type ToDays = z.infer<typeof ToDays>
/** `partial`: something in there nobody could read, so nobody may say "you're free". */
export type Days = { events: Event[]; partial?: true }
