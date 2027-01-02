// What the brain is told about a job, and what's made of what comes back from their apps. The rules were tried on pretend apps and real ones: context/tools/brain/jobs.mjs and real.mjs. Change them only with those.
import type { Detail, Reader } from '@kakite/core/cards/card'
import { withoutCodes } from '@kakite/core/inbox/codes'
import type { Link } from '@kakite/core/kept/job'
import { randomBytes } from 'node:crypto'
import { CUT, isFilled, OTHERS_IN_IT } from '../kinds.ts'

/** How much of one answer goes to the brain. A mailbox can come back as a whole book. */
const LONGEST = 24_000,
  DEEPEST = 8,
  LEAST_ROW = 160,
  LEAST = 40
/** Letters nobody sees, which some emails are full of, and long empty stretches. */
const NOTHING_THERE = /[\s\u034F\u00AD\u200B-\u200D\u2060\uFEFF]{3,}/g
/** The whole of a picture or a file, written as letters. Nobody can read that. */
const CODED = /^[A-Za-z0-9+/_=-]{300,}$/
/** Where an app keeps its own codes. One this long isn't said again without a mistake, so it gets a short name here. */
const A_CODES_NAME = /(?:^|_)(?:id|key|token|cursor)$|(?:Id|Key|Token|Cursor)$/,
  LONG_CODE = 60
const EMPTY = ['', 'null', '[]', '{}']
export type Codes = Record<string, string>
/** An app can answer with a whole book of them. */
const MOST_CODES = 500
/** The same the other way round, so that nobody looks through all of them for each. */
const NAMED_IN = new WeakMap<Codes, Map<string, string>>()
const namesIn = (codes: Codes) => {
  const had = NAMED_IN.get(codes) ?? new Map(Object.entries(codes).map(([its, is]) => [is, its]))
  NAMED_IN.set(codes, had)
  return had
}
/** Nobody outside can guess what we call one here, so no app can say that it's called "Maya". */
const newCode = (many: number) => `code_${many + 1}_${randomBytes(3).toString('hex')}`

/** An app sends the same letter once more, written for machines. Whoever thinks can read that too. */
const FOR_MACHINES = /^[A-Za-z0-9+/_-]{16,}={0,2}$/,
  /** What an email is about stands beside its words, and says what the number in it is for. */ A_LINE = 300,
  MOST_BESIDE = 2_000
const besideIn = (value: object, more: string) =>
  [...Object.values(value).filter((one) => typeof one === 'string' && one.length <= A_LINE), more]
    .join('\n')
    .slice(0, MOST_BESIDE)
/** A code to sign in is for their own eyes, so nobody who thinks ever hears it (rule 28). */
function withoutTheirs(said: string, name: string, beside: string): string | undefined {
  if (A_CODES_NAME.test(name) && !/\s/.test(said)) return said
  const now = withoutCodes(said, beside)
  if (now !== said || !FOR_MACHINES.test(said)) return now
  const read = Buffer.from(said, 'base64url').toString()
  return withoutCodes(read, beside) === read ? said : undefined
}
function tidied(value: unknown, codes: Codes, name = '', deep = 0, beside = ''): unknown {
  if (typeof value === 'string') {
    if (value.length > LONG_CODE && A_CODES_NAME.test(name) && !/[\s\p{Cc}]/u.test(value)) {
      const names = namesIn(codes),
        had = names.get(value)
      if (had) return had
      if (names.size < MOST_CODES) {
        const its = newCode(names.size)
        codes[its] = value
        names.set(value, its)
        return its
      }
    }
    return CODED.test(value)
      ? undefined
      : withoutTheirs(
          value.replaceAll(NOTHING_THERE, (gap) => (gap.includes('\n') ? '\n' : ' ')),
          name,
          beside,
        ) || undefined
  }
  if (typeof value !== 'object' || value === null) return value ?? undefined
  if (deep > DEEPEST) return undefined
  if (Array.isArray(value))
    return value.map((one) => tidied(one, codes, name, deep + 1, beside)).filter((one) => one !== undefined)
  const near = besideIn(value, beside)
  // "Nobody else is in it" is worth more than an empty line: without it, nobody knows.
  return Object.fromEntries(
    Object.entries(value)
      .map(
        ([key, is]) =>
          [key, tidied(is, codes, key, deep + 1, near) ?? (OTHERS_IN_IT.test(key) ? null : undefined)] as const,
      )
      .filter(([key, is]) => is !== undefined && (OTHERS_IN_IT.test(key) || !EMPTY.includes(JSON.stringify(is)))),
  )
}
/** How far it goes down, a list not counted. */
const insidesOf = (value: unknown): number =>
  typeof value !== 'object' || value === null
    ? 0
    : Math.max(0, ...Object.values(value).map(insidesOf)) + (Array.isArray(value) ? 0 : 1)
const sizeOf = (value: unknown) => JSON.stringify(value)?.length ?? 0
/**
 * As much of it as there's room for. What's said in a few letters stays whole: who, when, about what. Every row of a list gets the same.
 * Of what's left a long text or a flat list, like what's attached, gets three shares, and what has more inside of itself gets one: there an app often says it all once more. It stays whole data, because our own code reads it too.
 */
function fitted(value: unknown, room: number): unknown {
  if (sizeOf(value) <= room) return value
  if (typeof value === 'string') {
    const most = Math.floor(room) - LEAST
    return most < LEAST ? undefined : `${value.slice(0, most)}… (${value.length - most} more letters)`
  }
  if (typeof value !== 'object' || value === null) return undefined
  const isList = Array.isArray(value),
    many = isList ? value.length : 0,
    all = Object.entries(value).slice(0, isList ? Math.max(1, Math.floor(room / LEAST_ROW)) : undefined),
    more = isList ? many - all.length : 0
  const parts = all
      .map(([name, is]) => ({
        name,
        is,
        extra: isList ? 1 : name.length + 4,
        size: sizeOf(is),
        shares: !isList && insidesOf(is) > 1 ? 1 : 3,
      }))
      .toSorted((a, b) => a.size / a.shares - b.size / b.shares),
    got = new Map<string, unknown>()
  let left = room - 2 - (more ? LEAST : 0),
    shares = parts.reduce((sum, one) => sum + one.shares, 0)
  for (const { name, is, extra, shares: its } of parts) {
    const some = fitted(is, (left * its) / shares - extra)
    shares -= its
    if (OTHERS_IN_IT.test(name) && !isList) {
      got.set(
        name,
        some === undefined || (sizeOf(some) < sizeOf(is) && !isFilled(some))
          ? CUT
          : Array.isArray(some) && Array.isArray(is) && some.length < is.length
            ? [...some, CUT]
            : some,
      )
      left -= sizeOf(got.get(name)) + extra
      continue
    }
    if (some === undefined || EMPTY.includes(JSON.stringify(some))) continue
    got.set(name, some)
    left -= sizeOf(some) + extra
  }
  if (isList)
    return [...all.flatMap(([name]) => (got.has(name) ? [got.get(name)] : [])), ...(more ? [`… and ${more} more`] : [])]
  return Object.fromEntries(all.flatMap(([name]) => (got.has(name) ? [[name, got.get(name)]] : [])))
}
/** What the brain hears of an app's answer. `codes` takes the long ones, and `realIn` puts them back where the app needs them. */
export const forBrain = (data: unknown, codes: Codes) => JSON.stringify(fitted(tidied(data, codes), LONGEST) ?? {})
export const realIn = <T>(value: T, codes: Codes): T =>
  (typeof value === 'string'
    ? Object.hasOwn(codes, value)
      ? codes[value]
      : value
    : Array.isArray(value)
      ? value.map((one) => realIn(one, codes))
      : typeof value === 'object' && value !== null
        ? Object.fromEntries(Object.entries(value).map(([name, is]) => [name, realIn(is, codes)]))
        : value) as T

/* ---------- what a person sees of it ---------- */

/** "GOOGLECALENDAR_CREATE_EVENT" is "Create event", for when the brain didn't say it better. */
export const plainName = (action: string, app: string) => {
  const words = action
    .replace(new RegExp(`^${app}_`, 'i'), '')
    .toLowerCase()
    .replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const OPENS = ['htmllink', 'permalink', 'webviewlink', 'web_url', 'html_url', 'display_url', 'share_url', 'url', 'link']
/** Where the thing itself is, if the app says so. The one nearest to the top is about the thing, the others about what's in it. */
export function linkIn(data: unknown): string | undefined {
  let level: unknown[] = [data]
  for (let deep = 0; deep < DEEPEST && level.length; deep += 1) {
    const all = level.filter((one): one is object => typeof one === 'object' && one !== null)
    for (const name of OPENS)
      for (const one of all)
        for (const [key, is] of Object.entries(one))
          if (key.toLowerCase() === name && typeof is === 'string' && is.startsWith('https://')) return is
    level = all.flatMap((one) => Object.values(one))
  }
  return undefined
}

const NAMES = [
  'real_name',
  'displayName',
  'display_name',
  'full_name',
  'name',
  'title',
  'summary',
  'email',
  'content',
  'subject',
]
/** Everything in it that has names, from the top down. */
export function* objects(value: unknown): Generator<Record<string, unknown>> {
  if (typeof value !== 'object' || value === null) return
  if (!Array.isArray(value)) yield value as Record<string, unknown>
  for (const inside of Object.values(value)) yield* objects(inside)
}
const ITS_CODE = /^(?:id|gid|uuid|key|email|address)$|_id$|Id$/
/** What people call the thing behind an app's own code for it: "C0B12" is "#general". A chat between two has no name of its own, so it's called like whoever is in it. */
export function nameOf(id: string, read: unknown[]): string | undefined {
  let isIn: string | undefined
  for (const one of objects(read))
    if (Object.entries(one).some(([key, is]) => is === id && ITS_CODE.test(key))) {
      for (const key of NAMES) {
        const is = one[key]
        if (typeof is === 'string' && is && is !== id) return is
      }
      if (typeof one.user === 'string' && one.user !== id) isIn ??= one.user
    }
  return isIn ? nameOf(isIn, read) : undefined
}

const ITS_OWN = /^(?:id|gid|uuid|ts)$/i,
  ANY_CODE = /(?:_id|Id)$/
/** The app's own name for what a step made or changed: the one at the top of its answer, and never the one of what that's in. Nothing when it isn't clear. */
export function ownIn(value: unknown, deep = 0): string[] {
  if (typeof value !== 'object' || value === null || deep > DEEPEST) return []
  if (Array.isArray(value)) return value.flatMap((one) => ownIn(one, deep + 1))
  const codes = (which: RegExp) =>
    Object.entries(value)
      .filter(([key, is]) => which.test(key) && (typeof is === 'string' || typeof is === 'number') && is !== '')
      .map(([, is]) => String(is))
  const own = codes(ITS_OWN),
    inside = Object.values(value)
      .map((one) => ownIn(one, deep + 1))
      .filter(({ length }) => length > 0),
    others = codes(ANY_CODE)
  return own.length ? own : inside.length === 1 ? inside[0]! : !inside.length && others.length === 1 ? others : []
}

const EMAIL = /[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/,
  NAMED = /^\s*"?([^"<]+?)"?\s*<([^>]+)>\s*$/,
  SHORT_ENOUGH = 200
/** An address that stands where an app keeps addresses was put there by the app. One inside a text was put there by whoever wrote it. */
const A_TEXT = /name|title|subject|text|body|content|snippet|descri|message|note|summary|comment/i
function isFromAText(address: string, said: string, read: unknown[]) {
  if (said.toLowerCase().includes(address)) return false
  for (const one of objects(read))
    for (const [key, is] of Object.entries(one))
      if (!A_TEXT.test(key))
        for (const text of Array.isArray(is) ? is : [is])
          if (
            typeof text === 'string' &&
            text.length < SHORT_ENOUGH &&
            !/\s{2}|\n/.test(text) &&
            (text.trim().toLowerCase() === address || NAMED.exec(text)?.[2]?.toLowerCase() === address)
          )
            return false
  return true
}
/** What they call somebody: from 'Maya Cole <maya@…>', wherever that stands. */
function calledIn(address: string, read: unknown[]) {
  for (const one of objects(read))
    for (const is of Object.values(one)) {
      const [, name, its] = typeof is === 'string' && is.length < SHORT_ENOUGH ? (NAMED.exec(is) ?? []) : []
      if (name && its?.toLowerCase() === address) return name.trim()
    }
  return nameOf(address, read)
}
const flat = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flatMap(flat)
    : typeof value === 'object' && value !== null
      ? Object.values(value).flatMap(flat)
      : isFilled(value)
        ? [String(value)]
        : []

const ALL_EMAILS = new RegExp(EMAIL, 'g'),
  BETWEEN_TWO = /[,;\n]\s*(?=(?:[^"]*"[^"]*")*[^"]*$)/
/** One box can hold several: "maya@…, "Cole, Tom" <tom@…>". Each is somebody, and none may be missing on the card. What has no address belongs to the next one, or stands there by itself. */
function eachIn(text: string): string[] {
  if ((text.match(ALL_EMAILS)?.length ?? 0) < 2) return [text]
  const all: string[] = []
  let before = ''
  for (const part of text
    .split(BETWEEN_TWO)
    .map((one) => one.trim())
    .filter(Boolean)) {
    const its = part.match(ALL_EMAILS) ?? []
    if (!its.length) before += `${part}, `
    else if (NAMED.test(part)) {
      all.push(before + part)
      before = ''
    } else {
      if (before) all.push(before.slice(0, -2))
      before = ''
      all.push(...its)
      const rest = its
        .reduce((left, one) => left.replace(one, ' '), part)
        .replaceAll(/[<>()\s]+/g, ' ')
        .trim()
      if (rest) all.push(rest)
    }
  }
  return before ? [...all, before.slice(0, -2)] : all
}
/** Each one it goes to, as it was written into the action. */
export const eachReader = (args: Record<string, unknown>, to: string[]) => [
  ...new Set(to.flatMap((name) => flat(args[name])).flatMap(eachIn)),
]
/** Who gets it, taken from what really goes to the app and not from what the brain says about it. */
export function readersOf(
  args: Record<string, unknown>,
  to: string[],
  said: string,
  read: unknown[],
  codes: Codes = {},
): Reader[] {
  const all = eachReader(args, to)
  return all.map((one) => {
    const [, called, inside] = NAMED.exec(one) ?? [],
      address = (inside ?? EMAIL.exec(one)?.[0])?.toLowerCase()
    if (!address) return { name: nameOf(one, read) ?? realIn(one, codes) }
    const name = called ?? calledIn(address, read) ?? address
    return { name, ...(name !== address && { address }), ...(isFromAText(address, said, read) && { found: true }) }
  })
}

const TO_THEM = /^(?:to|recipients?|to_?recipients)$/i,
  FROM_HERE = /^(?:from|sender)$/i,
  LABELS = /^label/i,
  addressesOf = (one: Record<string, unknown>, key: RegExp) =>
    Object.entries(one)
      .filter(([name]) => key.test(name))
      .flatMap(([, is]) => flat(is))
      .flatMap((text) => text.toLowerCase().match(ALL_EMAILS) ?? [])
/** A message of theirs to this address lies in what was read: it's under "Sent", or it's from the address they're signed in with. */
export function wroteTo(address: string, mine: string | null, read: unknown[]) {
  for (const one of objects(read))
    if (
      addressesOf(one, TO_THEM).includes(address.toLowerCase()) &&
      (Object.entries(one).some(([key, is]) => LABELS.test(key) && flat(is).includes('SENT')) ||
        (mine !== null && addressesOf(one, FROM_HERE).includes(mine.toLowerCase())))
    )
      return true
  return false
}

const A_TIME = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/
/** "2027-01-02T19:00:00+01:00" is "Saturday, 2 January, 19:00". Without a zone it's the time where they are, so it stays as it stands. */
function inWords(value: string, zone: string) {
  const time = A_TIME.exec(value)
  if (!time) return value
  const isDay = value.length === 10,
    at = new Date(isDay || !time[1] ? `${value}${isDay ? 'T00:00:00' : ''}Z` : value)
  return Number.isNaN(at.getTime())
    ? value
    : new Intl.DateTimeFormat('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        ...(!isDay && { hour: '2-digit', minute: '2-digit' }),
        timeZone: time[1] ? zone : 'UTC',
      }).format(at)
}
export const nowThere = (at: Date, zone: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: zone }).format(at)

/** Something is there, also when it's "no" or "none": that says who isn't told. */
const isThere = (value: unknown): boolean =>
  Array.isArray(value)
    ? value.some(isThere)
    : typeof value === 'object' && value !== null
      ? Object.values(value).some(isThere)
      : value !== undefined && value !== null && value !== ''
const THE_USUAL = ['primary', 'me', 'default']
const shownAs = (value: unknown): string[] =>
  value === true
    ? ['Yes']
    : value === false
      ? ['No']
      : Array.isArray(value)
        ? value.flatMap(shownAs)
        : typeof value === 'object' && value !== null
          ? Object.values(value).flatMap(shownAs)
          : isThere(value)
            ? [String(value)]
            : []
/** Everything else that goes along, whole, so nothing on its way out is unseen. `shown`: the inputs that stand on the card already, exactly as they are. */
export function detailsOf(
  args: Record<string, unknown>,
  shown: string[],
  zone: string,
  read: unknown[],
  codes: Codes = {},
): Detail[] {
  return Object.entries(args)
    .filter(([name, value]) => !shown.includes(name) && isThere(value) && !THE_USUAL.includes(String(value)))
    .map(([name, value]) => {
      const called = name
        .replaceAll(/([a-z])([A-Z])/g, '$1 $2')
        .replaceAll(/[_.]+/g, ' ')
        .toLowerCase()
      const is = shownAs(value),
        names = is.map((one) => nameOf(one, read)),
        plain = names.length && names.every((one) => one !== undefined) ? called.replace(/ ids?$/, '') : called
      return {
        name: plain.charAt(0).toUpperCase() + plain.slice(1),
        is: is.map((one, i) => names[i] ?? inWords(realIn(one, codes), zone)).join(', '),
      }
    })
}

type Said = {
  type?: string
  content?: { type?: string; text?: string; annotations?: { type?: string; url?: string; title?: string }[] }[]
}
const LONGEST_TITLE = 160
/** Its last words, without the marks of a document, and the pages it took them from. */
export function answerIn(output: Said[]): { says: string; links: Link[] } {
  const parts = output.filter(({ type }) => type === 'message').flatMap(({ content = [] }) => content)
  const says = parts
    .map(({ text = '' }) => text)
    .join('\n')
    .replaceAll(/\s*\(\[[^\]]*\]\([^)]*\)(?:[;,]? *\[[^\]]*\]\([^)]*\))*\)/g, '')
    .replaceAll(/\[([^\]]+)\]\((?:https?:)[^)]*\)/g, '$1')
    .replaceAll(/\*\*|__|`/g, '')
    .replaceAll(/^#+ /gm, '')
    .trim()
  const links = parts
    .flatMap(({ annotations = [] }) => annotations)
    .flatMap(({ type, url, title }) =>
      type === 'url_citation' && url?.startsWith('https://')
        ? [
            {
              says: new URL(url).hostname.replace(/^www\./, ''),
              to: withoutTraces(url),
              ...(title?.trim() && { name: title.trim().slice(0, LONGEST_TITLE) }),
            },
          ]
        : [],
    )
  return { says, links: links.filter(({ to }, i) => links.findIndex((one) => one.to === to) === i).slice(0, 4) }
}
/** The pages that a search itself named. The clever part can't make these up. */
export const citedIn = (heard: Said[]) =>
  heard
    .filter(({ type }) => type === 'message')
    .flatMap(({ content }) => (Array.isArray(content) ? content : []))
    .flatMap(({ annotations = [] }) => annotations)
    .flatMap(({ type, url }) => (type === 'url_citation' && url && URL.canParse(url) ? [url, withoutTraces(url)] : []))
/** Where we came from is nobody's business. */
function withoutTraces(url: string) {
  const to = new URL(url)
  const names = [...to.searchParams.keys()].filter((name) => name.startsWith('utm_'))
  for (const name of names) to.searchParams.delete(name)
  return to.toString()
}
