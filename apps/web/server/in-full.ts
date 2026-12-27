// Days and hours written out, so that the model never has to work one out.
const DAY_MS = 86_400_000
const inFull = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const NEAR: Partial<Record<number, string>> = { [-1]: 'yesterday', 0: 'today', 1: 'tomorrow' }

/** "Friday, January 1, 2027 (tomorrow)", so nobody has to work it out. */
export function dayInFull(day: string, now: string) {
  const at = Date.parse(`${day}T00:00:00Z`)
  if (Number.isNaN(at)) return day
  const near = NEAR[Math.round((at - Date.parse(`${now.slice(0, 10)}T00:00:00Z`)) / DAY_MS)]
  return `${inFull.format(at)}${near ? ` (${near})` : ''}`
}
/** "15:00, 3:00 PM": whichever way it's written later, it's the same time. */
export function timeInFull(time: string) {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return `${time}, ${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}
