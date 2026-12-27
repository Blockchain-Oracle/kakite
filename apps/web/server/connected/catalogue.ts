// Every app that can be connected, from Composio's own list: the most used first, and two versions of one app shown once.
import type { App, Way } from '@app/core/connected/contract'

/** One entry of their list, as far as we read it. */
export type Entry = {
  slug: string
  name: string
  app?: string | null
  no_auth?: boolean
  auth_schemes?: string[] | null
  composio_managed_auth_schemes?: string[] | null
  meta: { description?: string | null; logo?: string | null; app_url?: string | null; tools_count?: number; categories?: { id: string }[] | null }
}
export type Listed = App & { logo: string; /** Where the app itself opens. */ site?: string; /** It looks anywhere on the web for whatever it's given. */ isOpenWeb?: true; /** People write to each other in it. */ isForWords?: true }

const KEYS = new Set(['API_KEY', 'BEARER_TOKEN', 'BASIC', 'BASIC_WITH_JWT'])
const LONGEST_ABOUT = 160
/** It has nothing to do with what was typed. */
const NOWHERE = 5

/** Kinds of app that people open on an ordinary day. The rest are for running a company or writing software. */
const EVERYDAY = new Set(['email', 'calendar', 'scheduling-&-booking', 'notes', 'documents', 'spreadsheets', 'team-chat', 'file-management-&-storage', 'task-management', 'phone-&-sms', 'video-conferencing', 'video-&-audio', 'social-media-accounts', 'places-&-weather', 'online-courses', 'health-&-fitness', 'music', 'shopping', 'food-&-nutrition'])
/** Asking one of these tells the whole web what was asked. */
const OPEN_WEB = /web-search|scraping|browser|serp|proxy/
const FOR_WORDS = new Set(['email', 'team-chat', 'phone-&-sms', 'communication'])
/** Its first kind is what it mainly is. One that needs a key is nobody's first. */
const isEveryday = (entry: Entry) => wayOf(entry) === 'sign-in' && EVERYDAY.has(entry.meta.categories?.[0]?.id ?? '')

/** How it's connected, or nothing when it needs us to register with that company first. */
export function wayOf({ no_auth: isOpen, auth_schemes: ways, composio_managed_auth_schemes: managed }: Entry): Way | undefined {
  // Nothing of theirs is in an app without a sign-in.
  if (isOpen) return undefined
  if (managed?.length || ways?.includes('DCR_OAUTH')) return 'sign-in'
  return ways?.some((way) => KEYS.has(way)) ? 'key' : undefined
}

/** Signing in with their own permission first, then without one, then with a key. */
const rank = (entry: Entry) => (entry.composio_managed_auth_schemes?.length ? 0 : wayOf(entry) === 'sign-in' ? 1 : 2)

const siteOf = (address: string | null | undefined) => (address && URL.canParse(address) && new URL(address).protocol === 'https:' ? { site: new URL(address).href } : {})

const short = (text: string) => {
  const plain = text.replaceAll(/\s+/g, ' ').trim()
  const first = plain.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain
  return first.length <= LONGEST_ABOUT ? first : `${first.slice(0, LONGEST_ABOUT).replace(/\s+\S*$/, '')}…`
}

/** Their list as people should see it: what's used every day, then the rest, each in the order it came in. */
export function asListed(entries: readonly Entry[]): Listed[] {
  const best = new Map<string, Entry>()
  for (const entry of entries) {
    if (!wayOf(entry) || entry.meta.tools_count === 0) continue
    const key = (entry.app || entry.name).toLowerCase()
    const known = best.get(key)
    // Setting a key again keeps its place, so the better version stands where the more used one stood.
    if (!known || rank(entry) < rank(known)) best.set(key, entry)
  }
  const all = [...best.values()]
  return [...all.filter(isEveryday), ...all.filter((entry) => !isEveryday(entry))].flatMap((entry) => {
    const way = wayOf(entry)
    return way ? [{ slug: entry.slug, name: entry.app || entry.name, about: short(entry.meta.description ?? ''), way, logo: entry.meta.logo ?? '', ...siteOf(entry.meta.app_url), ...(entry.meta.categories?.some(({ id }) => OPEN_WEB.test(id)) ? { isOpenWeb: true as const } : {}), ...(entry.meta.categories?.some(({ id }) => FOR_WORDS.has(id)) ? { isForWords: true as const } : {}) }] : []
  })
}

const bare = (text: string) => text.normalize('NFKD').replaceAll(/\p{M}/gu, '').toLowerCase()

/** The app itself, then a whole word of its name, then what starts with it, holds it, or is about it. */
export function findApps(apps: readonly Listed[], wanted: string): Listed[] {
  const word = bare(wanted.trim())
  if (!word) return [...apps]
  const place = ({ name, slug, about }: Listed) => {
    const own = bare(name)
    const parts = own.split(/[\s.-]+/)
    if (own === word || slug === word) return 0
    if (parts.includes(word)) return 1
    if (own.startsWith(word) || parts.some((part) => part.startsWith(word))) return 2
    return own.includes(word) ? 3 : bare(about).includes(word) ? 4 : NOWHERE
  }
  return apps.map((app) => ({ app, at: place(app) })).filter(({ at }) => at < NOWHERE).toSorted((a, b) => a.at - b.at).map(({ app }) => app)
}
