// What an app has to be able to do before Kakite can say what's in somebody's calendar there.
import type { Event } from '@kakite/core/day/event'
import type { Run } from '../apps/look-into.ts'

export type Found = { events: Omit<Event, 'at' | 'app'>[]; partial?: true }
/** `me`: whom the app says they are. */
export type Reader = (span: { from: string; until: string }, run: Run, me: string | null) => Promise<Found>
