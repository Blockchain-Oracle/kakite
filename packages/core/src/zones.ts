// A day and a time where somebody is, as a moment. Their device and our server are often in different zones, and neither says so.
const A_LOCAL_TIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/
const PARTS = {
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
} as const
const partsThere = (at: Date, zone: string) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...PARTS })
      .formatToParts(at)
      .map(({ type, value }) => [type, value]),
  )
/** How far a zone's own clocks are ahead at that moment. */
export function aheadMs(at: Date, zone: string) {
  const is = partsThere(at, zone)
  return (
    Date.parse(`${is.year}-${is.month}-${is.day}T${is.hour}:${is.minute}:${is.second}Z`) -
    Math.floor(at.getTime() / 1_000) * 1_000
  )
}
const AN_HOUR_MS = 3_600_000
/** "2026-12-31T09:00", by the clocks where they are, as a moment. Looked at twice, because the clocks may change in between. In the night they go back, half past one comes twice, and it's the first one: an alarm that's early can be snoozed. */
export function momentThere(words: string, zone: string): Date | undefined {
  const [, day, time] = A_LOCAL_TIME.exec(words) ?? [],
    as = Date.parse(`${day}T${time}:00Z`)
  if (!day || Number.isNaN(as)) return undefined
  const at = new Date(as - aheadMs(new Date(as - aheadMs(new Date(as), zone)), zone)),
    before = new Date(at.getTime() - AN_HOUR_MS)
  return partsNow(before, zone) === as ? before : at
}
/** Which day it is there: "2026-12-30". */
export const dayThere = (at: Date, zone: string) => {
  const is = partsThere(at, zone)
  return `${is.year}-${is.month}-${is.day}`
}
/** What the clock on their wall says, counted as if it hung in Greenwich. */
export const partsNow = (at: Date, zone: string) => Math.floor(at.getTime() / 1_000) * 1_000 + aheadMs(at, zone)
