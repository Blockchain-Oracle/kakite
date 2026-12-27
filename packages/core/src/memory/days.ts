// Which days does a piece of text talk about? Worked out here, so a day never depends on what a model thinks it is.

export type Days = { from: string; to: string }

const DAY_MS = 86_400_000
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const month = `(${MONTHS.map((name) => `${name}|${name.slice(0, 3)}`).join('|')})`
const ANY = new RegExp(
  [
    String.raw`\b(?<iso>\d{4}-\d{2}-\d{2})\b`,
    String.raw`\b(?<first>${month.slice(1, -1)})\.? (?<dayAfter>\d{1,2})(?:st|nd|rd|th)?\b`,
    String.raw`\b(?<dayBefore>\d{1,2})(?:st|nd|rd|th)?(?: of)? (?<second>${month.slice(1, -1)})\b`,
    String.raw`\b(?<near>today|tonight|tomorrow|yesterday)\b`,
    String.raw`\b(?:(?<side>last|next|this) )?(?<week>week(?:end)?|${WEEK.join('|')})s?\b`,
  ].join('|'),
  'gi',
)

const asDay = (at: number) => new Date(at).toISOString().slice(0, 10)
const atOf = (day: string) => Date.parse(`${day}T00:00:00Z`)
export const dayAfter = (day: string, many: number) => asDay(atOf(day) + many * DAY_MS)
const one = (day: string): Days => ({ from: day, to: day })

/** "January 12" is the one that's nearest, not one that's always still to come. */
function nearest(name: string, date: number, today: string): Days[] {
  const at = MONTHS.findIndex((full) => full.startsWith(name.toLowerCase().slice(0, 3)))
  const year = Number(today.slice(0, 4))
  const all = [year - 1, year, year + 1].map((which) => new Date(Date.UTC(which, at, date))).filter((day) => day.getUTCDate() === date)
  const [best] = all.toSorted((a, b) => Math.abs(a.getTime() - atOf(today)) - Math.abs(b.getTime() - atOf(today)))
  return best ? [one(asDay(best.getTime()))] : []
}

/** A weekday can be the one that's coming or the one that was. Both are given when nothing says which, the coming one first. */
function weekday(name: string, side: string | undefined, today: string): Days[] {
  const ahead = (WEEK.indexOf(name) - new Date(atOf(today)).getUTCDay() + 7) % 7
  const [coming, gone] = [one(dayAfter(today, ahead)), one(dayAfter(today, ahead - 7))]
  return side === 'last' ? [gone] : side ? [coming] : [coming, gone]
}

function weekOf(name: string, side: string | undefined, today: string): Days[] {
  const sinceMonday = (new Date(atOf(today)).getUTCDay() + 6) % 7
  const monday = dayAfter(today, -sinceMonday + (side === 'last' ? -7 : side === 'next' ? 7 : 0))
  if (name === 'weekend') return [{ from: dayAfter(monday, 5), to: dayAfter(monday, 6) }]
  return side ? [{ from: monday, to: dayAfter(monday, 6) }] : []
}

const NEAR: Record<string, number> = { today: 0, tonight: 0, tomorrow: 1, yesterday: -1 }

export function daysIn(text: string, today: string): Days[] {
  return [...text.matchAll(ANY)].flatMap(({ groups = {} }): Days[] => {
    const { iso, first, dayAfter: after, dayBefore, second, near, side, week } = groups
    if (iso) return Number.isNaN(atOf(iso)) ? [] : [one(iso)]
    if (first && after) return nearest(first, Number(after), today)
    if (second && dayBefore) return nearest(second, Number(dayBefore), today)
    if (near) return [one(dayAfter(today, NEAR[near.toLowerCase()] ?? 0))]
    const name = week?.toLowerCase()
    if (!name) return []
    return name.startsWith('week') ? weekOf(name, side?.toLowerCase(), today) : weekday(name, side?.toLowerCase(), today)
  })
}

export const isWithin = (day: string, days: readonly Days[]) => days.some(({ from, to }) => from <= day && day <= to)
