// What this Mac learned about itself while it did something for them: "Gmail is signed in, in Zen." It lies in this Mac's own file and goes when they sign out.
import { browserFor, LONGEST_HERE, MOST_TOLD_HERE, sayHere, seenHere, stillKnown, type KnownHere, type PageSeen } from '@kakite/core/known-here'
import { keep, kept } from './kept.ts'

/** Opened so long ago at the most, a page to sign in on is about that one. */
const STILL_ABOUT_MS = 120_000
let opened: { site: string; at: number } | undefined
export const openedPage = (page: string) => { const site = URL.parse(page)?.hostname; opened = site ? { site, at: Date.now() } : undefined }

export function sawPage(page: Omit<PageSeen, 'wanted'>) {
  const wanted = opened && Date.now() - opened.at < STILL_ABOUT_MS ? opened.site : undefined
  opened = undefined
  keep({ knownHere: seenHere(kept().knownHere ?? [], { ...page, wanted }) })
}
export const allHere = (): KnownHere[] => stillKnown(kept().knownHere ?? [])
/** What goes along with something they ask. */
export const toldHere = () => allHere().filter(({ is }) => is !== 'opens').slice(0, MOST_TOLD_HERE).map((one) => sayHere(one).slice(0, LONGEST_HERE))
export const browserOf = (page: string) => browserFor(allHere(), page)
/** Without a name: all of it. */
export const forgetHere = (name?: string) => { opened = undefined; keep({ knownHere: name === undefined ? undefined : allHere().filter((one) => one.name !== name) }) }
