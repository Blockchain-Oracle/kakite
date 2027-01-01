// An app that isn't connected and isn't on this computer still has a page of its own, and they may be signed in there. For an email that's a page with who gets it and what it's about already filled in.
// The words never go into an address: a browser keeps those, a page to sign in on gets them too, and Google answers long ones with an error. They're written into the box once it's there.
import { BOX, lettersOf } from '../deeds/pressing.ts'
import type { Piece } from '../asking/seeing.ts'
import type { KnownHere } from '../device/known-here.ts'

/** `address`: where it goes, when that's known. `about`: its subject. */
export type ToWrite = { app: string; address?: string | undefined; about?: string | undefined }

const filled = (page: string, its: Record<string, string>) => {
  const all = Object.entries(its)
    .filter(([, is]) => is)
    .map(([name, is]) => `${name}=${encodeURIComponent(is)}`)
  return all.length ? `${page}${page.includes('?') ? '&' : '?'}${all.join('&')}` : page
}
/** Outlook reads an address twice, and "anna+news@" would become "anna news@" (office-js 4127). */
const readTwice = (address: string) => address.replaceAll('+', '%2B')

/** Where a new email begins. An app can have two, and they're signed in at one of them. */
const LETTERS: Record<string, ((to: string, about: string) => string)[]> = {
  gmail: [(to, su) => filled('https://mail.google.com/mail/?view=cm&fs=1&tf=1', { to, su })],
  outlook: [
    (to, subject) => filled('https://outlook.office.com/mail/deeplink/compose', { to: readTwice(to), subject }),
    (to, subject) => filled('https://outlook.live.com/mail/0/deeplink/compose', { to: readTwice(to), subject }),
  ],
  yahoo: [(to, subject) => filled('https://compose.mail.yahoo.com/', { to, subject })],
}
/** Where people write to each other. Whose chat it is has to be looked up there. */
const CHATS: Record<string, string> = {
  slack: 'https://app.slack.com/client',
  microsoft_teams: 'https://teams.microsoft.com/v2/',
  whatsapp: 'https://web.whatsapp.com/',
  telegram: 'https://web.telegram.org/a/',
  discord: 'https://discord.com/channels/@me',
  instagram: 'https://www.instagram.com/direct/inbox/',
  facebook: 'https://www.facebook.com/messages/',
  linkedin: 'https://www.linkedin.com/messaging/',
}
export const canWriteAt = ({ app, address }: ToWrite) => (app in LETTERS ? Boolean(address) : app in CHATS)

/** Nobody can connect it, so the list of apps doesn't have it. They can still write there. */
export const NOT_IN_THE_LIST: Record<string, string> = { yahoo: 'Yahoo Mail' }

const hostOf = (page: string) => new URL(page).hostname.replace(/^www\./, '')
const isAt = (page: string, { sites }: KnownHere) => sites.includes(hostOf(page))
/** `isLetter`: only the words are missing there. `isOut`: it's known that nobody is signed in there today, so nothing has to be opened to find out. */
export function pageToWrite(
  { app, address = '', about = '' }: ToWrite,
  known: readonly KnownHere[] = [],
): { page: string; isLetter: boolean; isOut: boolean } | undefined {
  const isLetter = app in LETTERS,
    pages = isLetter
      ? address
        ? LETTERS[app]!.map((page) => page(address, about))
        : []
      : CHATS[app]
        ? [CHATS[app]]
        : [],
    is = (how: KnownHere['is']) => (page: string) => known.some((one) => one.is === how && isAt(page, one)),
    page = pages.find(is('in')) ?? pages.find((one) => !is('out')(one)) ?? pages[0]
  return page ? { page, isLetter, isOut: pages.every(is('out')) } : undefined
}

/** What the box for the words is called. In another language it's simply the biggest one. */
const ITS_BOX = /\b(?:message|mail|letter)\b.*\b(?:body|text|content|editor)\b|\bbody\b/i,
  /** The boxes for names and for the subject are one line high, and so is the one a browser has its address in. */ TWO_LINES = 56
export function bodyOf(pieces: readonly Piece[]): number | undefined {
  const boxes = pieces.flatMap(({ is, words, at }, piece) =>
      is === BOX && at && at[3] >= TWO_LINES ? [{ piece, isCalled: ITS_BOX.test(words), size: at[2] * at[3] }] : [],
    ),
    [first] = boxes.toSorted((one, two) => Number(two.isCalled) - Number(one.isCalled) || two.size - one.size)
  return first?.piece
}
/** The address really arrived on that page. Some show a name once they know it, and keep the address beside it. */
export const isFor = (pieces: readonly Piece[], address: string) => {
  const wanted = lettersOf(address)
  return pieces.some(({ words, now = '' }) => lettersOf(words).includes(wanted) || lettersOf(now).includes(wanted))
}
