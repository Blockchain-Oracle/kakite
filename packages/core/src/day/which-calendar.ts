// "My calendar", "the work calendar", "Google Calendar": which of their accounts they mean by it. Without a word for it, it's all of them.
import { FIRST_APPS } from '../apps/app.ts'
import type { Mine } from '../apps/pages.ts'
import { CALENDARS, type CalendarApp } from './event.ts'

const isReadable = (app: string): app is CalendarApp => (CALENDARS as readonly string[]).includes(app)
const nameOf = (app: string) => (FIRST_APPS.find((one) => one.app === app)?.name ?? app).toLowerCase()
const ANY = /^(?:(?:my|the|our) )?(?:calendars?|schedule|diary|agenda|planner)$/

/** All the accounts that are meant. None: the one they'd have to connect first. Nothing at all: a rule can't tell, or may not look. */
export function calendarsCalled(said: string, mine: readonly Mine[]): string[] | CalendarApp | undefined {
  const all = mine.filter(({ app }) => isReadable(app)),
    its = said.replace(/^(?:my|the|our) /, ''),
    named = CALENDARS.find((app) => [nameOf(app), `${nameOf(app)} calendar`].includes(its)),
    own = all.filter(({ called }) => called && its === `${called.toLowerCase()} calendar`),
    meant = ANY.test(said) ? all : named ? all.filter(({ app }) => app === named) : own
  if (!meant.length) return ANY.test(said) || named ? (named ?? CALENDARS[0]) : undefined
  const ids = meant.flatMap(({ id, mayRead }) => (id && mayRead ? [id] : []))
  return ids.length === meant.length ? ids : undefined
}
