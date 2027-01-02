// "My email", "Gmail", "the work inbox": which of their accounts they mean by it. Only what a rule of ours can read. Anything else is for somebody who thinks.
import { FIRST_APPS, isMail, TO_PEOPLE } from '../apps/app.ts'
import type { Mine } from '../apps/pages.ts'
import { isCalendar, type CalendarApp } from '../day/event.ts'
import { calendarsCalled } from '../day/which-calendar.ts'
import { INBOXES, type InboxApp } from './thread.ts'

/** Said before it, and it changes nothing. */
const AROUND = /^(?:(?:my|our|the|all|any|some|new|newest|latest|unread|recent|incoming) )+/,
  EMAIL = String.raw`(?:e-?mails?|mails?|(?:e?-?mail )?inbox(?:es)?|mailbox(?:es)?)`,
  IS_EMAIL = new RegExp(`^${EMAIL}$`),
  /** "Gmail", "Gmail inbox", "emails in Gmail". */
  isCalled = (said: string, name: string) =>
    new RegExp(`^(?:${EMAIL} (?:in|on|from) )?${name}(?: (?:${EMAIL}|messages?))?$`).test(said)
/** "Did anybody write to me?" is about every place where people write to them, and so are "my messages". */
const ANYWHERE = /^(?:me|(?:direct )?messages?|dms?|chats?)$/,
  /** "Who's waiting for me in Slack?" */ ME_IN = /^me (?:in|on|by) (?=\S)/

const bare = (said: string) => said.replace(ME_IN, '').replace(AROUND, '')
const isReadable = (app: string): app is InboxApp => (INBOXES as readonly string[]).includes(app)
const nameOf = (app: string) => (FIRST_APPS.find((one) => one.app === app)?.name ?? app).toLowerCase()

/** All of them, if a rule may look into every one. */
function of(all: readonly Mine[], orElse: string) {
  if (!all.length) return isReadable(orElse) ? orElse : undefined
  const ids = all.flatMap(({ id, app, mayRead }) => (id && mayRead && isReadable(app) ? [id] : []))
  return ids.length === all.length ? ids : undefined
}

/** Where somebody can wait for them: wherever people write, and in their calendar, when somebody asked them to come. */
export function waitsCalled(said: string, mine: readonly Mine[]): string[] | InboxApp | CalendarApp | undefined {
  const its = bare(said)
  if (!ANYWHERE.test(its)) return inboxCalled(said, mine) ?? calendarsCalled(its, mine)
  const write = inboxCalled(said, mine),
    calendars = mine.flatMap(({ id, app, mayRead }) => (id && mayRead && isCalendar(app) ? [id] : []))
  return typeof write === 'string' && calendars.length
    ? calendars
    : Array.isArray(write)
      ? [...write, ...calendars]
      : write
}

/** The same, and never a chat: only an email can be put away. */
export function mailCalled(said: string, mine: readonly Mine[]): string[] | 'gmail' | undefined {
  const all = inboxCalled(said, mine)
  if (!Array.isArray(all)) return all === 'gmail' ? all : undefined
  return all.every((id) => mine.some((one) => one.id === id && one.app === 'gmail')) ? all : undefined
}

/** All the accounts that are meant. None: what they'd have to connect first. Nothing at all: a rule can't tell, or may not look. */
export function inboxCalled(said: string, mine: readonly Mine[]): string[] | InboxApp | undefined {
  const its = bare(said)
  if (ANYWHERE.test(its))
    return of(
      mine.filter(({ app }) => TO_PEOPLE.includes(app)),
      INBOXES[0],
    )
  if (IS_EMAIL.test(its))
    return of(
      mine.filter(({ app }) => isMail(app)),
      INBOXES[0],
    )
  const [named] = TO_PEOPLE.filter((app) => isCalled(its, nameOf(app)))
  if (named)
    return of(
      mine.filter(({ app }) => app === named),
      named,
    )
  const own = mine.filter(({ app, called = '' }) => {
    const name = called.toLowerCase()
    return (
      name &&
      its.startsWith(`${name} `) &&
      (isMail(app) && IS_EMAIL.test(its.slice(name.length + 1))
        ? true
        : isCalled(its.slice(name.length + 1), nameOf(app)))
    )
  })
  return own.length ? of(own, '') : undefined
}
