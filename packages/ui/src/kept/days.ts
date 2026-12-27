import type { Language } from '@app/core/i18n'
import type { FrameWords } from '@app/core/i18n/frame'

const DAY_MS = 86_400_000
export const dayStart = (at: number) => new Date(at).setHours(0, 0, 0, 0)

/** "Today", "Yesterday", or the day itself. */
export function dayName(at: number, language: Language, { today, yesterday }: Pick<FrameWords['kept'], 'today' | 'yesterday'>) {
  const [day, now] = [dayStart(at), dayStart(Date.now())]
  if (day === now) return today
  if (day === dayStart(now - DAY_MS / 2)) return yesterday
  const isThisYear = new Date(day).getFullYear() === new Date(now).getFullYear()
  return new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', ...(isThisYear ? {} : { year: 'numeric' }) }).format(day)
}

const atNoon = (day: string) => new Date(`${day}T12:00:00`).getTime()
const NEAR_DAYS = 6
/** A day that's coming, as short as it can be said: "tomorrow", "Friday", "March 3". */
export function dayAhead(day: string, language: Language, time?: string) {
  const at = atNoon(day)
  const ahead = Math.round((at - (dayStart(Date.now()) + DAY_MS / 2)) / DAY_MS)
  const name =
    Math.abs(ahead) < 2
      ? new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(ahead, 'day')
      : new Intl.DateTimeFormat(language, ahead > 0 && ahead <= NEAR_DAYS ? { weekday: 'long' } : { month: 'long', day: 'numeric' }).format(at)
  return time ? `${name}, ${new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(new Date(`2000-01-01T${time}:00`)).replaceAll(' ', '\u00A0')}` : name
}
