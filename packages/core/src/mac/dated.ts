// A task as Reminders and Calendar want it: their own day and hour, with no time zone to get wrong.
import { ALL_DAY_HOUR, EVENT_ALERT_MINUTES, EVENT_MINUTES } from '../constants/doing.ts'
import { type Dated, titleOf } from '../doing/calendar.ts'
import type { DatedForMac } from './contract'

const numbers = (text: string, between: string) => text.split(between).map(Number)

export function datedForMac(task: Dated & { day: string }): DatedForMac {
  const [year = 0, month = 1, day = 1] = numbers(task.day, '-')
  const [hour, minute] = task.time ? numbers(task.time, ':') : []
  const shared = { title: titleOf(task), year, month, day, every: task.every ?? undefined }
  if (task.kind === 'reminder') return { ...shared, hour: hour ?? ALL_DAY_HOUR, minute: minute ?? 0 }
  return { ...shared, hour, minute, minutes: task.minutes ?? EVENT_MINUTES, place: task.place ?? undefined, alertMinutes: hour === undefined ? undefined : EVENT_ALERT_MINUTES }
}
