// Places inside an app that have an address: “Show me my drafts.” opens them in the browser they’re signed in with. Nothing of ours stands there.
import { sites } from '../now/offers.ts'
import { FIRST_APPS, type App } from './app.ts'

/** One of their apps, and who they are there. `mayRead`: they let Kakite look into it without asking each time. */
export type Mine = Pick<App, 'app' | 'who' | 'called'> & { id?: string; mayRead?: boolean }
type Page = {
  called: string[]
  at: (who: string) => string
  /** Kakite can say itself what’s in it. So it’s only opened when they say “open”. */ isTold?: true
}

const asWho = (who: string) => (who ? `authuser=${encodeURIComponent(who)}` : ''),
  /** Everybody has the same address there, and it finds the account by its email. */
  gmail = (place: string) => (who: string) =>
    `https://mail.google.com/mail/u/${who ? `?${asWho(who)}` : '0/'}#${place}`,
  /** What people have for themselves lies in another place than what their work gave them. */
  AT_HOME = /@(?:outlook|hotmail|live|msn)\./i,
  outlook = (place: string) => (who: string) =>
    AT_HOME.test(who) ? `https://outlook.live.com/mail/0/${place}` : `https://outlook.office.com/mail/${place}`
const DRAFTS = ['drafts', 'draft emails', 'email drafts', 'mail drafts'],
  SENT = ['sent mail', 'sent emails', 'sent mails', 'sent messages', 'sent folder'],
  INBOX = ['inbox', 'mailbox'],
  SPAM = ['spam', 'spam folder', 'junk', 'junk mail', 'junk folder'],
  CALENDAR = ['calendar']
const PAGES: Record<string, Page[]> = {
  gmail: [
    { called: DRAFTS, at: gmail('drafts') },
    { called: SENT, at: gmail('sent') },
    { called: SPAM, at: gmail('spam') },
    { called: ['starred emails', 'starred mail'], at: gmail('starred') },
    { called: INBOX, at: gmail('inbox'), isTold: true },
  ],
  outlook: [
    { called: DRAFTS, at: outlook('drafts') },
    { called: SENT, at: outlook('sentitems') },
    { called: SPAM, at: outlook('junkemail') },
    { called: INBOX, at: outlook('inbox'), isTold: true },
    {
      called: CALENDAR,
      at: (who) =>
        `https://outlook.${AT_HOME.test(who) ? 'live' : 'office'}.com/calendar/${AT_HOME.test(who) ? '0/' : ''}view/day`,
      isTold: true,
    },
  ],
  googlecalendar: [
    {
      called: CALENDAR,
      at: (who) => `https://calendar.google.com/calendar/r/day${who ? `?${asWho(who)}` : ''}`,
      isTold: true,
    },
  ],
}
const nameOf = (app: string) => FIRST_APPS.find((one) => one.app === app)?.name ?? app
/** “drafts”, “Gmail drafts”, “drafts in Gmail”. */
const isCalled = (said: string, called: string, name: string) =>
  [called, `${name} ${called}`, `${called} in ${name}`, `${called} on ${name}`].includes(said)

/** `mine`: what they connected. With none of those it can be any we know, and they say which. `isOpened`: they said “open”, and not “show me”. */
export function pagesCalled(said: string, mine: readonly Mine[], how: { isOpened: boolean }): Place[] {
  const theirs = pagesOf(said, mine, how)
  return theirs.length
    ? theirs
    : pagesOf(
        said,
        Object.keys(PAGES).map((app) => ({ app })),
        how,
      )
}
export type Place = { says: string; is: string }
/** Only in what they connected. */
export function pagesOf(said: string, mine: readonly Mine[], { isOpened }: { isOpened: boolean }): Place[] {
  const of = ({ app, who = '', called }: Mine, isOne: boolean) => {
    const name = nameOf(app),
      page = PAGES[app]?.find(
        (one) => (isOpened || !one.isTold) && one.called.some((its) => isCalled(said, its, name.toLowerCase())),
      )
    return page ? [{ says: isOne ? name : `${name}, ${called ?? who}`, is: page.at(who) }] : []
  }
  return mine.flatMap((one) => of(one, mine.filter(({ app }) => app === one.app).length === 1))
}

/** Where their email lies. With none of it connected it's the one of the address they signed in with, and when that says nothing it's none. `only`: they said which. */
export function inboxesOf(mine: readonly Mine[], who: string, only?: 'gmail' | 'outlook'): Place[] {
  const own = /@(?:gmail|googlemail)\./i.test(who) ? 'gmail' : AT_HOME.test(who) ? 'outlook' : undefined,
    theirs = mine.filter(({ app }) => !only || app === only),
    app = only ?? own,
    guessed: Mine[] = app ? [{ app, ...(app === own && { who }) }] : []
  return pagesOf('inbox', theirs.some((one) => PAGES[one.app]) ? theirs : guessed, { isOpened: true })
}

/** What people call the app a page belongs to: “Gmail”, and not “mail.google.com”. */
export function appAt(page: string): string | undefined {
  try {
    const app = sites[new URL(page).hostname]
    return app && nameOf(app)
  } catch {
    return undefined
  }
}
