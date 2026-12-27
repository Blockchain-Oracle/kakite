// The apps on this device they let us look in. Which ones there are is up to the device: a web page has none.
// Looking runs by itself, but only for a question that's about one of them, and only at the days or messages it's about.
import { LONGEST_LINE } from '../constants/memory.ts'
import { MOST_PLANNED } from '../constants/waiting.ts'
import type { Line } from '../memory/contract.ts'
import { type Days, daysIn } from '../memory/days.ts'
import type { Letter, Planned } from './contract.ts'
import { onNow } from './planned.ts'
import { type App, appsFor, daysOf } from './questions.ts'

export type Apps = {
  planned?: (days: Days) => Promise<readonly Planned[]>
  letters?: () => Promise<readonly Letter[]>
  /** The ones that could be looked in, if they said so. */
  offers: readonly App[]
}

let now: Apps = { offers: [] }
export const connectApps = (apps: Apps) => void (now = apps)

const CALENDAR = 'calendar:'
const MAIL = 'mail:'
/** The message a line is, as the mail app knows it. */
export const letterOf = ({ id }: Pick<Line, 'id'>) => (id.startsWith(MAIL) ? id.slice(MAIL.length) : undefined)

export const plannedLine = ({ id, title, day, time, until, place }: Planned): Line => ({
  id: `${CALENDAR}${id}:${day}`,
  kind: 'date',
  text: [title || '…', ...(place ? [place.replaceAll(/\s+/g, ' ')] : []), ...(until ? [`until ${until}`] : [])].join(', ').slice(0, LONGEST_LINE),
  who: [],
  said: 'you',
  at: Date.now(),
  from: CALENDAR,
  in: 'calendar',
  day,
  time,
})
export const letterLine = ({ id, from, subject, text, at }: Letter): Line => ({
  id: `${MAIL}${id}`,
  kind: 'moment',
  text: `${from} wrote${subject ? ` about “${subject}”` : ''}: ${text.replaceAll(/\s+/g, ' ')}`.slice(0, LONGEST_LINE),
  who: [from.slice(0, 80)],
  said: 'them',
  at,
  from: MAIL,
  in: 'mail',
})

/** As it's shown to them: the time it ends stands in the line for the mind, on a 24-hour clock and in English. */
export const titleOfPlanned = ({ text }: Pick<Line, 'text'>) => text.replace(/, until \d{2}:\d{2}$/, '')

/** For a message about a day: what they have on then. A calendar that's off or won't open has nothing to say. */
export async function plannedOn(days: readonly string[]): Promise<Line[]> {
  const { planned } = now
  const [from, to] = [days.toSorted()[0], days.toSorted().at(-1)]
  if (!planned || !from || !to) return []
  const all = await planned({ from, to }).catch(() => [])
  return all.filter(({ day }) => days.includes(day)).map(plannedLine)
}

/** What's in their calendar at this moment, such as the call they're about to be in. Nothing if they never let us look. */
export async function plannedNow(at: string): Promise<Planned | undefined> {
  const day = at.slice(0, 10)
  return onNow((await now.planned?.({ from: day, to: day }).catch(() => [])) ?? [], at)
}

export type Looked = {
  lines: readonly Line[]
  /** The days whose every event is in the lines, so a day without one is free. */
  calendar?: Days
  /** Everything unanswered from the last days is in the lines. */
  mail?: true
  /** It's about these, and they were never asked, or didn't answer. */
  missing: readonly { app: App; why: 'off' | 'failed' }[]
}

/** With what they asked just before: "And on Monday?" is still about the calendar. */
export async function lookInApps(signed: string, today: string, before?: string): Promise<Looked | undefined> {
  const { planned, letters, offers } = now
  const itself = appsFor(signed, today)
  const goesOn = itself.length === 0 && before !== undefined && /\?\s*$/.test(signed)
  const about = goesOn ? appsFor(before, today) : itself
  const wanted = about.filter((app) => offers.includes(app) || (app === 'calendar' ? planned : letters))
  if (wanted.length === 0) return undefined
  const days = daysOf(goesOn && daysIn(signed, today).length === 0 ? before : signed, today)
  const looks = await Promise.all(
    wanted.map(async (app): Promise<Partial<Looked>> => {
      const look = app === 'calendar' ? planned && (() => planned(days).then((all) => all.map(plannedLine))) : letters && (() => letters().then((all) => all.map(letterLine)))
      if (!look) return { missing: [{ app, why: 'off' }] }
      try {
        const lines = await look()
        // More than fits, so nothing may be said about the days after the last one that does.
        const shown = lines.slice(0, MOST_PLANNED)
        const last = shown.at(-1)?.day
        return app === 'mail' ? { lines: shown, mail: true } : { lines: shown, calendar: lines.length > shown.length && last ? { from: days.from, to: last } : days }
      } catch {
        return { missing: [{ app, why: 'failed' }] }
      }
    }),
  )
  return Object.assign({}, ...looks, { lines: looks.flatMap(({ lines = [] }) => lines), missing: looks.flatMap(({ missing = [] }) => missing) }) as Looked
}
