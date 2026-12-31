import { z } from 'zod'

export const CALENDAR = 'googlecalendar'
const longestMonthDays = 31
// A month can cross a clock change or a change in local time zone.
const dayMs = 86_400_000
export const CalendarWindow = z
  .strictObject({
    id: z.uuid(),
    n: z.int().nonnegative(),
    from: z.iso.datetime(),
    until: z.iso.datetime(),
  })
  .refine(({ from, until }) => {
    const span = Date.parse(until) - Date.parse(from)
    return span > 0 && span <= (longestMonthDays + 1) * dayMs
  })
export type CalendarWindow = z.infer<typeof CalendarWindow>

/** Only enough information for the day slips. Plain dates stay local. */
export type Landmark = { title: string; start: string; end?: string; repeats?: boolean }
export type CalendarReading = { events: Landmark[]; partial?: boolean }
