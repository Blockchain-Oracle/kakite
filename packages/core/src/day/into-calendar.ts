// "Tell him I'll come, and put dinner in my calendar": what of it goes into their calendar, and what's left for him.
// The letter that lies open says when it is, and it's the same time that stands in the strip under it. Whatever isn't certain is found too, but without a time: then somebody has to think, and it's never sent to him as it stands.
import type { At } from '../deeds/deed.ts'
import { listed } from '../listed.ts'
import { capital } from '../memory/until.ts'
import { firstName } from '../memory/who.ts'
import { A_TIME, A_TIME_BETWEEN } from '../sentence/when/only.ts'
import { AGAIN_AND_AGAIN } from '../sentence/when/every.ts'
import { askedIn, type Asked } from './asked.ts'
import type { CalendarApp } from './event.ts'
import { usuallyMs } from './how-long.ts'
import { HAS_A_DAY, timeIn, type Written } from './in-letter.ts'

/** The letter it's about, and who wrote it. */
export type About = Written & { name: string }
export type Put = {
  title: string
  start: Date
  end: Date
  /** They said which one. */ app?: CalendarApp
}
/** Without `put` there's such an order in it, and it isn't certain what goes in or when. */
export type Order = { /** What's left of the sentence. */ rest: string; put?: Put }

const AND = String.raw`(?:(?:and|then|also|plus|please)\s+)*`,
  ONE_AND = String.raw`(?:(?:and|then|also|plus)\s+)+`,
  CALENDAR = 'calendar|schedule|diary|agenda',
  /** "Put dinner in my calendar for Saturday at seven" */
  PUT = String.raw`(?:please\s+)?(?:(?:can|could)\s+you\s+)?(?:put|add|write|enter|save|note)\s+(?:down\s+)?(?<thing>[^.!?;,]+?)\s+(?:down\s+)?(?:in|into|to|on|onto)\s+my\s+(?:(?<which>\p{L}+)\s+)?(?:${CALENDAR})`,
  WHEN = String.raw`(?<when>(?:\s+(?!(?:and|then|also|plus|too|please)\b|as\s+well\b)[^\s.!?;,]+)*)`,
  LAST = new RegExp(
    String.raw`^(?:(?<rest>.+?)(?:(?<=[.!?…])\s+${AND}|\s*[;,]\s*${AND}|\s+${ONE_AND}))?${PUT}${WHEN}(?:\s+(?:too|as\s+well|also|please))*\s*[.!?]*$`,
    'isu',
  ),
  FIRST = new RegExp(
    String.raw`^${PUT}${WHEN}(?:\s+(?:too|as\s+well|please))*(?:\s*[.!?;,]\s*${AND}|\s+${ONE_AND})(?<rest>.+)$`,
    'isu',
  )
const WHICH: Record<string, CalendarApp> = { google: 'googlecalendar', outlook: 'outlook' }

/** "dinner on Saturday at seven": a time that stands at its end. */
const ENDS_IN_A_TIME = new RegExp(
    String.raw`^(?<title>.+?)\s+(?<time>(?:from|between) ${A_TIME}|(?:for )?${A_TIME_BETWEEN})$`,
    'iu',
  ),
  ONLY_A_TIME = new RegExp(
    String.raw`^(?:for |on |from |between )?${A_TIME}(?: (?:for|from|between) ${A_TIME})?$`,
    'u',
  ),
  IS_AGAIN = new RegExp(String.raw`\b${AGAIN_AND_AGAIN}`, 'u'),
  /** "Put it in my calendar": what, the letter has to say. */
  IT = /^(?:it|this|that|(?:(?:the|this|that) )?(?:one|date|time|day|event|appointment|invitation|invite|plan))$/i,
  /** More than one thing, or a whole thought. */
  NOT_A_NAME =
    /^(?:that|all|both|each|every|everything|everybody|these|those|them|him|her|me|us|you|what|when|where|who|how)\b|\band\b|\b(?:I|I['’]m|I['’]ll|if|because|so)\b/,
  MOST_WORDS = 8,
  HIM = /\b(?:him|her|them)$/i,
  ARTICLE = /^(?:an?|the|my|our)\s+/i
/** He says seven, they say eight. Then it isn't ours to know which one it is. */
const ANOTHER = /\b(?:but|instead|rather|later|earlier|better|other|another|can(?:no|['’])t|won['’]t|not)\b/i,
  ANY_TIME = new RegExp(String.raw`\b${A_TIME_BETWEEN}`, 'gu'),
  EARLY = /\bbreakfast\b/i,
  LATE = /\b(?:dinner|drinks|party|concert|opera|theat(?:er|re)|cinema|film|movie)\b/i,
  AN_ANSWER = /^(?:re|fwd?|aw|wg)\s*:/i
/** What people write to each other about. */
const THINGS =
    'breakfast|brunch|lunch|dinner|coffee|tea|drinks|party|birthday|wedding|concert|film|movie|barbecue|picnic|walk|meeting|call|interview|class|game|match',
  THING = new RegExp(String.raw`\b(?:${THINGS})\b`, 'gi')

const small = (said: string) =>
  said
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[.?!,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Nothing at all when nothing in it is for their calendar. */
export function intoCalendar(said: string, here: At, about?: About): Order | undefined {
  const all = said.trim().replace(/\s+/g, ' '),
    its = (LAST.exec(all) ?? FIRST.exec(all))?.groups
  if (!its) return undefined
  const rest = restOf(its.rest, all),
    thing = its.thing!,
    found = ENDS_IN_A_TIME.exec(thing)?.groups,
    time = [found?.time, its.when]
      .flatMap((one) => (one ? [small(one)] : []))
      .join(' ')
      .replace(/^for /, ''),
    app = its.which ? WHICH[its.which.toLowerCase()] : undefined
  if ((its.which && !app) || IS_AGAIN.test(small(all)) || (time && !ONLY_A_TIME.test(time))) return { rest }
  const title = titleOf(found?.title ?? thing, about),
    at = title ? timeOf(time, title, rest, here, about) : undefined
  if (!title || !at?.at) return { rest }
  const start = new Date(at.at),
    end = at.until ? new Date(at.until) : new Date(+start + usuallyMs(title))
  return +end <= here.now ? { rest } : { rest, put: { title, start, end, ...(app && { app }) } }
}

/** It stands for itself now, so it begins like a sentence, and ends like the whole one did. */
function restOf(rest: string | undefined, all: string) {
  const its = rest?.trim().replace(/[.!?]+$/, (ends) => ends[0]!) ?? ''
  return its && /[.!?]$/.test(all) && !/[.!?]$/.test(its) ? `${capital(its)}.` : capital(its)
}

function titleOf(thing: string, about: About | undefined): string | undefined {
  const its = thing.trim()
  if (IT.test(its)) return about && nameOfIt(about)
  if (NOT_A_NAME.test(its) || its.split(' ').length > MOST_WORDS) return undefined
  const name = its.replace(ARTICLE, '')
  if (HIM.test(name)) return about && capital(name.replace(HIM, firstName(about.name)))
  return capital(name)
}
/** What they write about, "Lunch with Maya". When it has no name, it's the subject, and else whoever it's with. Nothing, when nobody knows who wrote either. */
export function nameOfIt(about: About): string
export function nameOfIt(about: Written & { name?: string | undefined }): string | undefined
export function nameOfIt({ words, about, name }: Written & { name?: string | undefined }): string | undefined {
  const top = about && !AN_ANSWER.test(about) ? (ENDS_IN_A_TIME.exec(about)?.groups?.title ?? about).trim() : '',
    subject = ONLY_A_TIME.test(small(top)) ? '' : top,
    all = new Set([...`${subject}\n${words}`.matchAll(THING)].map(([one]) => one.toLowerCase())),
    [one, ...more] = all
  // "Tola's birthday party" says more than any word out of it.
  if (subject.split(' ').length > 1 && subject.search(THING) >= 0 && subject.split(' ').length <= MOST_WORDS)
    return capital(subject)
  const who = name && firstName(name)
  if (one && !more.length) return who ? `${capital(one)} with ${who}` : capital(one)
  return capital(subject || who || '') || undefined
}

/** "Dinner", when that's the one thing they ask about. */
export function thingAskedIn(words: string) {
  const [one, ...more] = new Set([...words.matchAll(THING)].map(([its]) => its.toLowerCase()))
  return one && !more.length ? capital(one) : undefined
}
/** "Dinner with Daniel, Maya and Sam", out of a question they asked all three. */
export const thingWith = (words: string, names: readonly string[]) =>
  [thingAskedIn(words), listed(names)].filter(Boolean).join(' with ')

/** What they say counts before what the letter says. Nothing when the two don't go together. */
function timeOf(time: string, title: string, rest: string, here: At, about: About | undefined): Asked | undefined {
  const theirs = about && timeIn(about, here)
  if (time) return pick(moments(time, here, theirs), title, theirs)
  return theirs?.at && !isAnother(rest, here, theirs) ? theirs : undefined
}
/** Only an hour is about the day of the letter. */
function moments(time: string, here: At, theirs: Asked | undefined) {
  const hasDay = HAS_A_DAY.test(time) || /\b(?:now|in)\b/.test(time)
  if (hasDay || !theirs) return askedIn(time, here)
  const day = new Date(`${theirs.day}T00:00Z`).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
  })
  return askedIn(`on ${day} ${time}`, here)
}
/** Seven is in the evening when it's for dinner, or when that's nearer to what the letter says. */
function pick(all: readonly Asked[], title: string, theirs: Asked | undefined): Asked | undefined {
  if (all.length < 2) return all[0]
  const inOrder = all.toSorted((a, b) => (a.at ?? '').localeCompare(b.at ?? '')),
    far = ({ at }: Asked) => Math.abs(Date.parse(at!) - Date.parse(theirs!.at!))
  if (EARLY.test(title)) return inOrder[0]
  if (LATE.test(title)) return inOrder.at(-1)
  return theirs?.at && all.every(({ at }) => at) ? all.toSorted((a, b) => far(a) - far(b))[0] : undefined
}
function isAnother(rest: string, here: At, theirs: Asked) {
  if (ANOTHER.test(rest)) return true
  return [...small(rest).matchAll(ANY_TIME)].some(([one]) => {
    const all = moments(one, here, theirs)
    return all.length > 0 && !all.some(({ day, at }) => (at ? at === theirs.at : day === theirs.day))
  })
}
