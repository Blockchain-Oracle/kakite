const DAY_MS = 86_400_000
const day = (when: Date) => new Date(when.getFullYear(), when.getMonth(), when.getDate()).getTime()

/** "Today", "Yesterday", or "Tuesday 12 January". */
export function dayOf(iso: string, now = new Date()) {
  const when = new Date(iso),
    ago = Math.round((day(now) - day(when)) / DAY_MS)
  if (ago === 0) return 'Today'
  if (ago === 1) return 'Yesterday'
  return when.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(when.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  })
}

export const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

/** Further away than this, "on Friday" would be another Friday. */
const THIS_WEEK = 6
/** "17:30" today, "9:00 tomorrow", "9:00 on Friday", or "27 January". */
export function whenAgain(iso: string, now = new Date()) {
  const when = new Date(iso),
    days = Math.round((day(when) - day(now)) / DAY_MS)
  if (days <= 0) return timeOf(iso)
  if (days > THIS_WEEK) return when.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
  return days === 1
    ? `${timeOf(iso)} tomorrow`
    : `${timeOf(iso)} on ${when.toLocaleDateString(undefined, { weekday: 'long' })}`
}

/** "today", "tomorrow", "Friday", "1 February": the day alone, of something still to come. */
export function whichDay(iso: string, now = new Date()) {
  const when = new Date(iso),
    days = Math.round((day(when) - day(now)) / DAY_MS)
  if (days <= 0) return 'today'
  if (days === 1) return 'tomorrow'
  return days <= THIS_WEEK
    ? when.toLocaleDateString(undefined, { weekday: 'long' })
    : when.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
}
/** "today at 17:30", "tomorrow at 9:00", or "on Friday 3 January at 9:00": for something still to come. */
export function comesOn(iso: string, now = new Date()) {
  const when = new Date(iso),
    days = Math.round((day(when) - day(now)) / DAY_MS)
  return `${days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `on ${dayOf(iso, now)}`} at ${timeOf(iso)}`
}

/** Until then the day says more than the month. */
const LONG_AGO_DAYS = 60
/** When something last was, short enough for under a picture: "Today, 17:12", "On Sunday", "28 December", "In May". */
export function lastTime(iso: string, now = new Date()) {
  const when = new Date(iso),
    days = Math.round((day(now) - day(when)) / DAY_MS),
    isThisYear = when.getFullYear() === now.getFullYear()
  if (days <= 0) return `Today, ${timeOf(iso)}`
  if (days === 1) return 'Yesterday'
  if (days <= THIS_WEEK) return `On ${when.toLocaleDateString(undefined, { weekday: 'long' })}`
  if (days <= LONG_AGO_DAYS) return when.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
  return `In ${when.toLocaleDateString(undefined, { month: 'long', ...(!isThisYear && { year: 'numeric' }) })}`
}

/** When somebody wrote, at the end of a row: "17:31", "Yesterday", "Tue", "28 Dec". */
export function shortWhen(iso: string, now = new Date()) {
  const when = new Date(iso),
    days = Math.round((day(now) - day(when)) / DAY_MS)
  if (days <= 0) return timeOf(iso)
  if (days === 1) return 'Yesterday'
  return days <= THIS_WEEK
    ? when.toLocaleDateString(undefined, { weekday: 'short' })
    : when.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** For how long already: "11:37 today", "yesterday", "Monday", "22 December". */
export function sinceWhen(iso: string, now = new Date()) {
  const when = new Date(iso),
    days = Math.round((day(now) - day(when)) / DAY_MS)
  if (days <= 0) return `${timeOf(iso)} today`
  if (days === 1) return 'yesterday'
  return days <= THIS_WEEK
    ? when.toLocaleDateString(undefined, { weekday: 'long' })
    : when.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
}

const A_DAY = /^\d{4}-\d{2}-\d{2}$/
/** What a calendar leaf shows. "2027-01-02" is that day wherever they are, and has no time. */
export const momentOf = (when: string) => new Date(A_DAY.test(when) ? `${when}T00:00` : when)
/** When something is, under its name: "Today, 19:00", "Saturday, 19:00", "Saturday 16 January". */
export function dayAndTime(when: string, now = new Date()) {
  const at = momentOf(when),
    days = Math.round((day(at) - day(now)) / DAY_MS),
    name =
      days === 1
        ? 'Tomorrow'
        : days > 1 && days <= THIS_WEEK
          ? at.toLocaleDateString(undefined, { weekday: 'long' })
          : dayOf(at.toISOString(), now)
  return A_DAY.test(when) ? name : `${name}, ${timeOf(at.toISOString())}`
}

const MINUTE_MS = 60_000,
  HOUR_MS = 60 * MINUTE_MS
export function agoOf(iso: string, now = Date.now()) {
  const ago = now - new Date(iso).getTime()
  if (ago < MINUTE_MS) return 'Now'
  if (ago < HOUR_MS) return `${Math.floor(ago / MINUTE_MS)} min ago`
  const name = dayOf(iso, new Date(now))
  return name === 'Today' ? `Today at ${timeOf(iso)}` : name
}
