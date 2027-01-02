// Does a whole sentence mean exactly one thing Kakite can do? Never a word inside one: "Open to ideas" opens nothing.
import { pagesCalled, pagesOf, type Mine } from '../apps/pages.ts'
import { DEED_NAMES, deedOf, type DeedName } from '../deeds/index.ts'
import type { At } from '../deeds/deed.ts'
import { askedIn, type Asked } from '../day/asked.ts'
import { A_RANGE, rangeIn } from '../day/range.ts'
import { askedSays } from '../day/says.ts'
import { weDo, weDoFor } from '../day/together.ts'
import { calendarsCalled } from '../day/which-calendar.ts'
import { inboxCalled, mailCalled, waitsCalled } from '../inbox/which-inbox.ts'
import type { Person } from '../memory/keeping.ts'
import { givesSecret } from '../memory/never.ts'
import { isCalled, isKin } from '../memory/who.ts'
import { AN_ORDER } from './an-order.ts'
import { bareOrder } from './bare.ts'
import { AGAIN_AND_AGAIN, everyIn, withoutBreath } from './when/every.ts'
import { PART_AT, type For } from './when/likely.ts'
import { A_TIME, A_TIME_BETWEEN } from './when/only.ts'
import { when } from './when/read.ts'
import { saysWhen } from './when/says.ts'
import { momentThere } from '../zones.ts'
import { saysEvery } from '../kept/every.ts'

type Slot =
  | 'app'
  | 'apps'
  | 'page'
  | 'inbox'
  | 'mail'
  | 'waits'
  | 'calendar'
  | 'when'
  | 'day'
  | 'days'
  | 'who'
  | 'doing'
  | 'thing'
  | 'long'
  | 'alarm'
  | 'reminder'
  | 'every'
  | 'level'
  | 'words'
  | 'text'
  | 'secret'
  | 'order'
const A_SPAN = `(?:(?:${A_TIME} )?(?:between|from) )?${A_TIME}(?: for (?:breakfast|lunch|dinner))?`
const SLOT: Record<Slot, string> = {
  app: String.raw`[\p{L}\p{N} .&+-]{1,40}?`,
  apps: String.raw`[\p{L}\p{N} .&+-]{1,60}?`,
  /** A place inside an app. */ page: String.raw`[\p{L}\p{N} ]{1,40}?`,
  /** Where people write to them. */ inbox: String.raw`[\p{L}\p{N} -]{1,40}?`,
  /** The same, and only where emails come. */ mail: String.raw`[\p{L}\p{N} -]{1,40}?`,
  /** And where somebody can wait for an answer. */ waits: String.raw`[\p{L}\p{N} -]{1,40}?`,
  calendar: String.raw`[\p{L}\p{N} -]{1,40}?`,
  /** A time somebody asks about, and "between two and four" too. */ when: A_SPAN,
  /** Only a day, or a part of one. */ day: A_TIME,
  /** "Next week", "this weekend": where to look for a time. */ days: A_RANGE,
  /** Somebody they know. */ who: String.raw`[\p{L}\p{N} .-]{1,40}?`,
  /** What two people do: "have lunch". */ doing: String.raw`[\p{L}\p{N} -]{1,40}?`,
  /** And the same with only a name for it: "lunch". */ thing: String.raw`[\p{L}\p{N} -]{1,40}?`,
  long: A_TIME,
  alarm: `(?:${AGAIN_AND_AGAIN}|${A_TIME})`,
  reminder: `(?:${AGAIN_AND_AGAIN}|${A_TIME_BETWEEN})`,
  every: AGAIN_AND_AGAIN,
  level: String.raw`\d{1,3}(?: ?percent)?|half|full`,
  words: String.raw`[\p{L}\p{N} .:/&+-]{1,80}?`,
  /** All the rest of it, whatever it says. */ text: '.+',
  /** The same, with a password or a code in it: "the wifi password is sunflower". */ secret: String.raw`(?:the|our|my|its?|this|that|your|an?)\b.+`,
  /** The same, and it's an order of its own. */ order: `${AN_ORDER}.*`,
}
const AN_ORDER_BEHIND = new RegExp(`(?:[,.;]|\\band\\b|\\bthen\\b) (?:(?:and|then) )*${AN_ORDER}`, 'u')
/** It stays as they said it, word for word. */
const isTheirs = (slot: Slot | undefined) => slot === 'text' || slot === 'order' || slot === 'secret'
const FINDS = /\{(\w+):(\w+)\}/g
/** From a whole sentence with holes to a rule. What's in square brackets may be there, from the inside out. */
function ruleOf(words: string, holeOf: (key: string, slot: Slot) => string) {
  let rule = ` ${words}`.replaceAll('(', '(?:')
  for (let was = ''; was !== rule;) {
    was = rule
    rule = rule.replaceAll(/\s*\[([^[\]]*)\]/g, (_, one: string) => `(?: (?:${one}))?`)
  }
  return new RegExp(`^${rule.replaceAll(FINDS, (_, key: string, slot: Slot) => holeOf(key, slot))}$`, 'u')
}
/** The same sentence with anything in its holes. The exact one is long and takes a moment the first time, so nearly all of them are left out with this. */
const looksLike = (words: string) => ruleOf(words, () => '.+')
export const slotsIn = (words: string) =>
  [...words.matchAll(FINDS)].map(([, key = '', slot = '']) => ({ key, slot: slot as Slot }))
/** With the ones nobody said a word for. */
export const holesIn = (words: string, fills: Record<string, string> = {}) =>
  [words, ...Object.keys(fills).map((hole) => `{${hole}}`)].join(' ')
const RULES = DEED_NAMES.flatMap((deed) =>
  (deedOf(deed).said ?? []).flatMap(({ words, with: fixed = {}, fills = {}, noVerb = false }) =>
    words.map((one) => ({
      deed,
      fixed,
      noVerb,
      like: looksLike(one),
      rule: ruleOf(one, (key, slot) => `(?<${key}>${SLOT[slot]})`),
      fills: Object.fromEntries(Object.entries(fills).map(([hole, is]) => [hole.split(':')[0]!, is])),
      slots: new Map(slotsIn(holesIn(one, fills)).map(({ key, slot }) => [key, slot])),
      hasText: slotsIn(one).some(({ slot }) => isTheirs(slot)),
      /** All that's left belongs to it, a "please" too. */ endsInText: /\{\w+:(?:text|order|secret)\}$/.test(one),
    })),
  ),
)

const bare = (word: string) => word.toLowerCase().replaceAll(/[’'"“”]|[.!?,]+$/g, '')
/** Where these words begin in what they said, as the how manieth word. */
function beginsAt(words: string, all: string[]) {
  const its = words.split(' ')
  return all.findIndex((_, at) => its.every((word, i) => bare(all[at + i] ?? '') === bare(word)))
}
/** The same words with the capitals they came with: "call Mum". */
function asSaid(words: string, said: string) {
  const all = said.split(/\s+/),
    from = beginsAt(words, all)
  return from < 0
    ? words
    : all
        .slice(from, from + words.split(' ').length)
        .join(' ')
        .replace(/[.!?,]+$/, '')
}
/** As they said it, letter for letter, as a sentence of its own. `toEnd`: everything from there on. */
function restOf(words: string, said: string, toEnd: boolean) {
  const whole = said.trim(),
    // Between two words there's always what was between them, so lines stay lines.
    all = whole.split(/(\s+)/),
    from = beginsAt(
      words,
      all.filter((_, i) => i % 2 === 0),
    ),
    ends = from + words.split(' ').length,
    rest = from < 0 ? words : all.slice(from * 2, toEnd ? undefined : ends * 2 - 1).join('')
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

/** "Tell Maya she gets in with 4471" has to be turned into "You get in". And with an order behind it, it isn't only for her. */
const canGoAsItIs = (words: string) =>
  givesSecret(words) &&
  !/\b(?:s?he|her|his|hers|him|they|them|their|theirs)\b/.test(words) &&
  !AN_ORDER_BEHIND.test(words)
const letters = (name: string) => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '')
/** Its whole name, or whole words of it that only one has: "Word" is Microsoft Word, "Goo" is nothing. */
export function appsCalled(said: string, apps: readonly string[]) {
  const same = apps.filter((app) => letters(app) === letters(said))
  return same.length ? same : apps.filter((app) => ` ${app.toLowerCase()} `.includes(` ${said} `))
}

/** One of a few it could mean: what stands on the button, and what's filled in then. */
export type Pick = { says: string; is: unknown }
export type Which = { key: string; of: Pick[] }
export type Found = { deed: DeedName; with: Record<string, unknown>; which?: Which }
const MOST_TO_PICK = 5
/** One that fits, several to pick from, or nothing. */
type Fits = { is: unknown } | { of: Pick[] } | undefined
const oneOf = (all: Pick[]): Fits =>
  all.length === 1 ? { is: all[0]!.is } : all.length && all.length <= MOST_TO_PICK ? { of: all } : undefined

/** "At seven tomorrow", read by the one reader of times. Said with nothing but a day, a reminder comes in the morning. */
function momentIn(kind: For, whole: string, { now, zone }: At): Fits {
  const its = when(whole, { for: kind, now: new Date(now), zone }),
    asPick = (at: Date): Pick => ({ says: saysWhen(at, { now, zone }), is: at.toISOString() })
  if (its.is === 'long' || its.is === 'at') return its.at.getTime() > now ? { is: its.at.toISOString() } : undefined
  if (its.is === 'unsure') {
    const all = its.could.flatMap((one) => ('at' in one ? [one.at] : []))
    return its.why === 'which-time' && all.length > 1 ? oneOf(all.map(asPick)) : undefined
  }
  if (its.is !== 'day') return undefined
  const at = momentThere(`${its.day}T${String(PART_AT[its.part ?? 'morning']).padStart(2, '0')}:00`, zone)
  return at && at.getTime() > now ? { is: at.toISOString() } : undefined
}
/** The same hour again and again, or one moment. */
const timeIn = (kind: For, said: string, whole: string, here: At): Fits =>
  COMES_AGAIN.test(said)
    ? oneOf(
        everyIn(said, { for: kind, now: new Date(here.now), zone: here.zone }).map((is) => ({
          says: saysEvery(is),
          is,
        })),
      )
    : momentIn(kind, whole, here)
const COMES_AGAIN = new RegExp(`^${AGAIN_AND_AGAIN}$`, 'u')
/** They want to see it, wherever that is. */
const SHOWS = /^(?:show|let) me\b/
/** Somebody has to read these: a condition, a second order, a change of mind. */
const NOT_A_NAME = /\b(?:if|when|then|after|before|unless|until|and|tell|ask)\b|^(?:(?:a|an|the|my|me|another|new) ?)+$/

export type With = {
  apps?: readonly string[] | undefined
  mine?: readonly Mine[] | undefined
  people?: readonly Person[] | undefined
  isInBox?: boolean
  can?: (deed: DeedName) => boolean
} & At
function fill(slot: Slot, said: string, its: Record<string, string | undefined>, whole: string, here: With): Fits {
  if (slot === 'app') return oneOf(appsCalled(said, here.apps ?? []).map((name) => ({ says: name, is: name })))
  if (slot === 'apps') {
    const all = said.split(/,? and |, /).map((name) => appsCalled(name.trim(), here.apps ?? []))
    return all.every((one) => one.length === 1) ? { is: all.flat() } : undefined
  }
  if (slot === 'page') {
    const how = { isOpened: !SHOWS.test(whole) },
      theirs = pagesOf(said, here.mine ?? [], how),
      // "Open my calendar": with none connected it's the one on this computer.
      own =
        how.isOpened && /\bmy\b/.test(whole)
          ? (here.apps ?? []).find((app) => letters(app) === letters(said))
          : undefined
    return theirs.length || !own ? oneOf(pagesCalled(said, here.mine ?? [], how)) : { is: own }
  }
  if (slot === 'inbox') {
    const all = inboxCalled(said, here.mine ?? [])
    return all && { is: all }
  }
  if (slot === 'mail') {
    const all = mailCalled(said, here.mine ?? [])
    return all && { is: all }
  }
  if (slot === 'waits') {
    const all = waitsCalled(said, here.mine ?? [])
    return all && { is: all }
  }
  if (slot === 'calendar') {
    const all = calendarsCalled(said, here.mine ?? [])
    return all && { is: all }
  }
  if (slot === 'when' || slot === 'day') {
    const all = askedIn(said, here).filter(({ at }) => slot === 'when' || !at)
    return oneOf(
      all.map((is: Asked) => ({
        // "Saturday at 7 in the morning", when it could be either.
        says: is.at && all.length > 1 ? saysWhen(new Date(is.at), here) : askedSays(is, here),
        is,
      })),
    )
  }
  if (slot === 'days') {
    const is = rangeIn(said, here)
    return is && { is }
  }
  if (slot === 'who') {
    // "The landlord" is theirs. "The seller" could be anybody.
    const called = isKin(said.replace(/^the /, '')) ? said.replace(/^the /, '') : said,
      all = (here.people ?? []).filter((one) => isCalled(one, called)),
      names = all.map(({ words, body: { name } }) => name ?? words)
    // Two with the same name can't be asked about by it.
    return new Set(names).size < all.length ? undefined : oneOf(all.map(({ id }, i) => ({ says: names[i]!, is: id })))
  }
  if (slot === 'doing' || slot === 'thing') {
    const is = (slot === 'doing' ? weDo : weDoFor)(said)
    return is === undefined ? undefined : { is }
  }
  if (slot === 'long') {
    const long = when(`timer for ${said}`, { for: 'timer', now: new Date(here.now), zone: here.zone })
    return long.is === 'long' ? { is: long.ms / 1_000 } : undefined
  }
  if (slot === 'alarm') return timeIn('alarm', said, `${/\bwake\b/.test(whole) ? 'wake ' : ''}alarm ${said}`, here)
  if (slot === 'reminder') return timeIn('reminder', said, `remind me ${said} to ${its.what ?? ''}`, here)
  if (slot === 'every') return timeIn('reminder', said, '', here)
  if (slot === 'level') return { is: said === 'half' ? 50 : said === 'full' ? 100 : Number.parseInt(said) }
  return undefined
}

/** `apps`: what's on this computer, handed in. Without it no app is found, and nothing is guessed. `can`: what can be done from here. */
export function orderIn(said: string, here: With): Found | undefined {
  const one = withoutBreath(bareOrder(said))
  // A list, two things at once, or a change of mind.
  const isSeveral = /[;\n]|,(?! and )/.test(one) || /[.!?] /.test(one)
  const found = new Map<string, Found>()
  for (const { deed, fixed, fills, noVerb, like, rule, slots, hasText, endsInText } of RULES) {
    const isOut = (noVerb && here.isInBox) || (isSeveral && !hasText) || !like.test(` ${one}`),
      got = isOut ? null : rule.exec(` ${one}`)
    if (!got) continue
    const heardNow = Object.entries(got.groups ?? {}).filter(([, value]) => value !== undefined),
      groups: Record<string, string | undefined> = { ...fills, ...Object.fromEntries(heardNow) }
    let its: Found | undefined = { deed, with: { ...fixed } }
    for (const [key, value] of Object.entries(groups)) {
      if (value === undefined) continue
      const slot = slots.get(key)!
      if (slot === 'secret' && !canGoAsItIs(value)) its = undefined
      else if (isTheirs(slot)) its.with[key] = restOf(value.trim(), said, endsInText)
      else if (slot === 'words') {
        its = NOT_A_NAME.test(key === 'name' ? value : value.replace(/\band\b/g, '')) ? undefined : its
        if (its) its.with[key] = asSaid(value.trim(), said)
      } else {
        const fits = fill(slot, value.trim(), groups, one, here)
        if (fits && 'is' in fits) its.with[key] = fits.is
        else if (fits && !its.which) its.which = { key, of: fits.of }
        else its = undefined
      }
      if (!its) break
    }
    if (!its || (!its.which && !deedOf(deed).takes.safeParse(its.with).success)) continue
    found.set(JSON.stringify(its), its)
  }
  // "Make it dark" is the Mac there, and Kakite on a page in a browser. So first comes what can be done from here, in the order of the list.
  const all = [...found.values()],
    { can = () => true } = here,
    deed = (all.find((its) => can(its.deed)) ?? all[0])?.deed,
    same = all.filter((its) => its.deed === deed)
  return same.length === 1 || (deed && deedOf(deed).isInOrder) ? same[0] : undefined
}
