import { CalendarWindow } from '@kakite/core/apps/calendar'
import { Fault } from '@kakite/core/faults'
import { askedTooOften } from '@kakite/server/asks'
import { calendarFor } from '@kakite/server/calendar'
import { forSomebody } from '@/server/answer.ts'

const monthReads = { window: 60, max: 30 }
export const POST = forSomebody(async ({ request, who }) => {
  if (await askedTooOften('calendar:' + who.id, monthReads)) throw new Fault('too-fast')
  return calendarFor(who.id, CalendarWindow.parse(await request.json()))
})
