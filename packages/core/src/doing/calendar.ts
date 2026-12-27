// A reminder or an event as a calendar file, which every calendar on every phone and computer opens.
import { ALL_DAY_HOUR, EVENT_ALERT_MINUTES, EVENT_MINUTES } from '../constants/doing.ts'
import { PRODUCT_NAME } from '../constants/product.ts'
import type { Every, PlanOf } from './contract'

export type Dated = PlanOf<'reminder' | 'event'>

const MINUTE_MS = 60_000
const REMINDER_MINUTES = 15
const LINE_BYTES = 74

/** "to call the bank" becomes "Call the bank". */
export function titleOf({ what }: Dated) {
  const bare = what.trim().replace(/^(to|about|that|of)\s+/i, '')
  return bare.charAt(0).toLocaleUpperCase() + bare.slice(1)
}

const escaped = (text: string) => text.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,').replaceAll(/\r?\n/g, '\\n')
const stamp = (at: Date) => at.toISOString().replaceAll(/[-:]|\.\d{3}/g, '')
const dayAfter = (day: string) => {
  const next = new Date(`${day}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

/** Long lines are cut and go on after a space, counted in bytes and never inside a letter. */
function folded(line: string) {
  const parts = ['']
  let bytes = 0
  for (const letter of line) {
    const size = new TextEncoder().encode(letter).length
    if (bytes + size > LINE_BYTES) {
      parts.push(' ')
      bytes = 1
    }
    parts[parts.length - 1] += letter
    bytes += size
  }
  return parts.join('\r\n')
}

const lengthOf = (task: Dated) => (task.kind === 'event' ? (task.minutes ?? EVENT_MINUTES) : REMINDER_MINUTES)
const alertOf = (task: Dated) => {
  // From midnight, when the day has no hour of its own.
  if (!task.time) return `PT${ALL_DAY_HOUR}H`
  return task.kind === 'event' ? `-PT${EVENT_ALERT_MINUTES}M` : 'PT0M'
}

const RULE: Record<Every, string> = { day: 'FREQ=DAILY', weekday: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', week: 'FREQ=WEEKLY', month: 'FREQ=MONTHLY', year: 'FREQ=YEARLY' }

const compact = (day: string) => day.replaceAll('-', '')
const startOf = (day: string, time: string) => new Date(`${day}T${time}:00`)

export function calendarFile(task: Dated & { day: string }, id: string, now = new Date()) {
  const { day, time } = task
  const title = escaped(titleOf(task))
  const when = time
    ? [`DTSTART:${stamp(startOf(day, time))}`, `DTEND:${stamp(new Date(startOf(day, time).getTime() + lengthOf(task) * MINUTE_MS))}`]
    : [`DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(dayAfter(day))}`]
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${PRODUCT_NAME}//EN`,
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${id}`,
    `DTSTAMP:${stamp(now)}`,
    ...when,
    ...(task.every ? [`RRULE:${RULE[task.every]}`] : []),
    `SUMMARY:${title}`,
    ...(task.kind === 'event' && task.place ? [`LOCATION:${escaped(task.place)}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${title}`,
    `TRIGGER:${alertOf(task)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(folded)
    .join('\r\n')
}

/** The same, ready to save in Google Calendar on the web. */
export function googleCalendarLink(task: Dated & { day: string }) {
  const { day, time } = task
  const dates = time ? `${stamp(startOf(day, time))}/${stamp(new Date(startOf(day, time).getTime() + lengthOf(task) * MINUTE_MS))}` : `${compact(day)}/${compact(dayAfter(day))}`
  const query = new URLSearchParams({ action: 'TEMPLATE', text: titleOf(task), dates, ...(task.every ? { recur: `RRULE:${RULE[task.every]}` } : {}), ...(task.kind === 'event' && task.place ? { location: task.place } : {}) })
  return `https://calendar.google.com/calendar/render?${query}`
}
