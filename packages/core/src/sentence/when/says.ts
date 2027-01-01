// A moment the way people say it: "at 7 in the morning", "tomorrow at 6:30 in the evening". For two that could be meant, and for what was set.
import { dayThere, partsNow } from '../../zones.ts'
import { DAY_MS, midnightOf } from './words.ts'

const WEEK_MS = 7 * DAY_MS
const partOf = (hour: number) =>
  hour < 4 ? 'at night' : hour < 12 ? 'in the morning' : hour < 18 ? 'in the afternoon' : hour < 22 ? 'in the evening' : 'at night' // prettier-ignore
/** "Tomorrow", "Friday", "3 May". Nothing for today. */
export function saysDay(at: Date, { now, zone }: { now: number; zone: string }) {
  const away = midnightOf(partsNow(at, zone)) - midnightOf(partsNow(new Date(now), zone))
  if (away === 0) return ''
  if (away === DAY_MS) return 'tomorrow'
  const as = (how: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { ...how, timeZone: 'UTC' }).format(new Date(dayThere(at, zone)))
  return away > 0 && away < WEEK_MS ? as({ weekday: 'long' }) : as({ day: 'numeric', month: 'long' })
}
export function saysWhen(at: Date, here: { now: number; zone: string }) {
  const wall = new Date(partsNow(at, here.zone)),
    hour = wall.getUTCHours(),
    minute = wall.getUTCMinutes()
  const clock =
    minute === 0 && hour % 12 === 0
      ? hour
        ? 'at noon'
        : 'at midnight'
      : `at ${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${partOf(hour)}`
  return [saysDay(at, here), clock].filter(Boolean).join(' ')
}
