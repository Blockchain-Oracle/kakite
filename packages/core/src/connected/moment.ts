// Apps write a moment in different ways: with a zone, in world time, or as it stands on the wall.
// People see their own wall, and what they change goes back in the way the app wrote it.

/** 2026-12-28, 2026-12-28T16:00, 2026-12-28T15:00:00.000Z, 2026-12-28 16:00:00+01:00. */
export const MOMENT = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/
const ZONED = /(?:Z|[+-]\d{2}:?\d{2})$/

export type Clock = { day: string; time?: string }

/** How it stands on their own wall. One without a zone is already theirs. */
export function onTheirWall(moment: string, zone: string): Clock {
  const [day = '', time] = moment.replace(' ', 'T').split('T')
  if (!time) return { day }
  const at = new Date(moment.replace(' ', 'T'))
  if (!ZONED.test(time) || Number.isNaN(at.getTime())) return { day, time: time.slice(0, 5) }
  // Swedish writes a day the way a computer does.
  const [there = '', clock = ''] = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(at).split(' ')
  return { day: there, time: clock }
}

const two = (n: number) => String(Math.trunc(n)).padStart(2, '0')
/** How far their wall is ahead of world time at that moment, in minutes. */
function aheadAt(at: number, zone: string) {
  const { day, time = '00:00' } = onTheirWall(`${new Date(at).toISOString().slice(0, 16)}:00Z`, zone)
  return (Date.parse(`${day}T${time}:00Z`) - Math.floor(at / 60_000) * 60_000) / 60_000
}

/** Another day or hour on their wall, written the way this one was. */
export function movedTo(moment: string, { day, time }: Clock, zone: string) {
  const [, mark = 'T', clock = ''] = moment.match(/^\d{4}-\d{2}-\d{2}([T ])(.+)$/) ?? []
  if (!clock || !time) return day
  const ending = clock.match(ZONED)?.[0] ?? ''
  /** ":00", ":00.000" or nothing. */
  const rest = clock.slice(5, clock.length - ending.length).replaceAll(/\d/g, '0')
  if (!ending) return `${day}${mark}${time}${rest}`
  const wall = Date.parse(`${day}T${time}:00Z`)
  // Asked twice, because the clocks may change in between.
  const ahead = aheadAt(wall - aheadAt(wall, zone) * 60_000, zone)
  if (ending === 'Z') return `${new Date(wall - ahead * 60_000).toISOString().slice(0, 16).replace('T', mark)}${rest}Z`
  return `${day}${mark}${time}${rest}${ahead < 0 ? '-' : '+'}${two(Math.abs(ahead) / 60)}${ending.includes(':') ? ':' : ''}${two(Math.abs(ahead) % 60)}`
}
