// What's in their calendar from one moment to another: for a day they ask about, and for the days in their Library.
import { CALENDARS, type CalendarApp, type Days, type ToDays } from '@kakite/core/day/event'
import { lookInto } from '../apps/look-into.ts'
import { google } from './google.ts'
import { outlook } from './outlook.ts'
import type { Reader } from './reader.ts'

const READERS: Record<CalendarApp, Reader> = { googlecalendar: google, outlook }

export async function daysFor(person: string, { at, from, until }: ToDays): Promise<Days> {
  const { one, run, still } = await lookInto(person, at, CALENDARS),
    { events, partial } = await READERS[one.app as CalendarApp]({ from, until }, run, one.as.who)
  await still()
  return { events: events.map((event) => ({ ...event, at: one.id, app: one.app })), ...(partial && { partial }) }
}
