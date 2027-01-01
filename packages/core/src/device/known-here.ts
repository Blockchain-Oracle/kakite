// How things work on this one computer: "Gmail is signed in, in Zen." It's about the computer and not about them, so it stays on it, and starts empty on the next one.
// It's only ever known from a page that was open in front of them because they asked for something there. Nobody looks into their browser's own files.
import { z } from 'zod'

/** `sites`: every address it had on the way. `in`: somebody is signed in there. `out`: nobody is, and that only counts today. `opens`: it's only known where. */
export const KnownHere = z.strictObject({
  name: z.string().max(80),
  sites: z.array(z.string().max(253)).min(1).max(8),
  browser: z.string().max(80).optional(),
  is: z.enum(['in', 'out', 'opens']),
  at: z.string().max(40),
})
export type KnownHere = z.infer<typeof KnownHere>
export const MOST_KNOWN_HERE = 40,
  LONGEST_HERE = 200

/** What a look at a page says about it. `wanted`: the address they opened just before. Google sends somebody who isn't signed in to another one. */
export type PageSeen = {
  site: string
  title?: string | undefined
  browser?: string | undefined
  wanted?: string | undefined
  pieces: readonly { words: string; is?: string | undefined }[]
}

const bare = (site: string) => site.toLowerCase().replace(/^www\./, '')
/** Places that are only there to get in. A list may be short: a box for a password says it too, and so does a button. */
const ONLY_TO_GET_IN = /^(?:accounts|login|log-in|signin|sign-in|auth|sso|idmsa|appleid)\./
const PRESSED = ['button', 'link', 'menu item'],
  ASKS_IN = /^(?:sign|log) ?in\b|^(?:sign in|log in|continue) with\b/i
/** Only somebody who's in has one of these. */
const IS_IN =
  /\b(?:sign ?out|log ?out|google account|account menu|my account|your account|your profile|user menu|profile picture)\b/i
const isGate = (site: string) => ONLY_TO_GET_IN.test(site)
function howIsIt({ site, pieces }: PageSeen): KnownHere['is'] {
  const hasAccount = pieces.some(
    ({ words, is }) => is !== undefined && words.length < LONGEST_HERE && IS_IN.test(words),
  )
  if (isGate(site) || pieces.some(({ is }) => is === 'password box')) return 'out'
  return hasAccount
    ? 'in'
    : pieces.some(({ words, is }) => is !== undefined && PRESSED.includes(is) && ASKS_IN.test(words.trim()))
      ? 'out'
      : 'opens'
}
/** Somebody has to sign in on this page first. */
export const isSignIn = (page: PageSeen) => howIsIt({ ...page, site: bare(page.site) }) === 'out'
const LONGEST_SITE_NAME = 24,
  BROWSERS = /\b(?:browser|chrome|firefox|safari|edge|zen|arc|brave|opera|vivaldi)\b/i
const lettersIn = (words: string) => words.toLowerCase().replaceAll(/[^\p{L}]/gu, ''),
  SHORTEST_LABEL = 3
/** "Lunch? - Mum" is a letter to somebody, and no site is called that. */
const isItsName = (name: string, site: string) =>
  lettersIn(site).includes(lettersIn(name)) ||
  bare(site)
    .split('.')
    .slice(0, -1)
    .some((label) => label.length >= SHORTEST_LABEL && lettersIn(name).includes(lettersIn(label)))
/** "Inbox (3) - sam@… - Gmail" is Gmail. Only the last part, and only when it's the site's own name: what comes before it is theirs. */
function nameOf(title: string | undefined, site: string): string {
  const last = title
    ?.split(/\s+[-–—|·]\s+/)
    .filter((one, i) => i > 0 && !BROWSERS.test(one))
    .at(-1)
    ?.trim()
  return last && last.length <= LONGEST_SITE_NAME && /^\p{Lu}[\p{L} .&+’']*$/u.test(last) && isItsName(last, site)
    ? last
    : bare(site)
}
const isToday = (at: string, now: Date) => new Date(at).toDateString() === now.toDateString()
/** They may have signed in themselves since yesterday. */
export const isOver = ({ is, at }: Pick<KnownHere, 'is' | 'at'>, now = new Date()) => is === 'out' && !isToday(at, now)
export const stillKnown = (all: readonly KnownHere[], now = new Date()) => all.filter((one) => !isOver(one, now))

/** What's known after this look. The newest stands first, and one place is there once. */
export function seenHere(all: readonly KnownHere[], page: PageSeen, now = new Date()): KnownHere[] {
  const site = bare(page.site),
    wanted = page.wanted && bare(page.wanted),
    is = howIsIt({ ...page, site }),
    its = [
      ...new Set([wanted, isGate(site) ? undefined : site].filter((one) => one !== undefined && one !== '')),
    ] as string[]
  // Google's own page to sign in, and nobody knows what for.
  if (!its.length) return stillKnown(all, now)
  const had = all.find(({ sites }) => sites.some((one) => its.includes(one))),
    rest = stillKnown(all, now).filter((one) => one !== had)
  const name = is === 'out' ? (had?.name ?? its[0]!) : nameOf(page.title, site)
  // A page that says nothing about it changes nothing: they were in, and they still are.
  const one: KnownHere = {
    name: name.includes('.') && had ? had.name : name,
    sites: [...new Set([...its, ...(had?.sites ?? [])])].slice(0, 8),
    ...((page.browser ?? had?.browser) && { browser: page.browser ?? had?.browser }),
    is: is === 'opens' && had && !isOver(had, now) ? had.is : is,
    at: now.toISOString(),
  }
  return [one, ...rest].slice(0, MOST_KNOWN_HERE)
}
export const sayHere = ({ name, browser, is }: KnownHere) =>
  is === 'in'
    ? `${name} is signed in${browser ? `, in ${browser}` : ''}.`
    : is === 'out'
      ? `Nobody is signed in at ${name} today.`
      : `${name} opens in ${browser ?? 'your browser'}.`
/** The browser they really use for it. */
export const browserFor = (all: readonly KnownHere[], page: string) => {
  const site = bare(URL.parse(page)?.hostname ?? '')
  return site ? all.find(({ is, sites }) => is === 'in' && sites.includes(site))?.browser : undefined
}
