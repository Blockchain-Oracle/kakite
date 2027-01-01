// What Kakite remembers: somebody they write to, and plain sentences about them. Here is what may never become one, what a sentence says by itself, and the words people see.
// It only ever holds what's true, never what to do. What's in front of them always goes first.
import type { Reader } from './cards/card.ts'
import { cardsIn } from './asking/seeing.ts'
import { factsChanged, factsIn, hasNot, namesChanged } from './signing/same-words.ts'
import {
  bareName,
  MOST_FACT,
  MOST_NAME,
  MOST_PLACES,
  newThing,
  nextOf,
  type Body,
  type Change,
  type From,
  type Place,
  type Thing,
} from './kept/thing.ts'
import { dayThere, momentThere } from './zones.ts'

export type Person = { id: string; words: string; body: Body<'person'> }
export type Fact = { id: string; words: string; body: Body<'fact'> }
type Kept = Pick<Thing, 'id' | 'kind' | 'words' | 'body'>
export const isPerson = <T extends Pick<Kept, 'kind'>>(one: T): one is T & { kind: 'person'; body: Body<'person'> } =>
  one.kind === 'person'
export const isFact = <T extends Pick<Kept, 'kind'>>(one: T): one is T & { kind: 'fact'; body: Body<'fact'> } =>
  one.kind === 'fact'

/* ---------- what's never kept ---------- */

const A_SECRET =
  /\b(?:pass\s?(?:words?|codes?|phrases?)|(?:seed|recovery|secret) phrases?|private keys?|cvv2?|cvc2?)\b/i
const A_PIN = /\bPINs?\b|\bpin (?:code|number|is|for)\b/
const A_CODE =
  /\b(?:security|door|alarm|gate|entry|entrance|access|log-?\s?in|sign-?\s?in|one-?\s?time|verification|confirmation|recovery|backup|unlock|safe|locker|bank|card|wi-?fi|2fa|authenticator|phone|sim|lock|garage|building|voicemail)(?:['’]s)? (?:codes?|keys?|combinations?)\b/i
/** "My code is 4471." A postcode and a dress code are no secret. */
const MY_CODE = /\b(?:my|our) (?:code|combination) (?:is|for|to)\b/i
/** What a machine made up: long, and both letters and digits. An address of a page or of somebody isn't one. */
const MADE_UP = /(?<![\w@./-])(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{24,}(?![\w@./-])/i
/** Passwords, codes and the numbers of cards. Never, also when they ask. */
export const isSecret = (words: string) =>
  [A_SECRET, A_PIN, A_CODE, MY_CODE, MADE_UP].some((one) => one.test(words)) || cardsIn(words).length > 0
export const NO_SECRETS = 'I don’t keep passwords.'
/** "Your best friend" in the middle of a sentence. */
export const inside = (called: string) => called.replace(/^Your /, 'your ')

const HEALTH = new RegExp(
  String.raw`\b(?:${[
    'health',
    'ill(?:ness)?',
    'sick(?:ness)?',
    'disease',
    'disorder',
    'syndrome',
    'condition',
    'diagnos\\w*',
    'symptoms?',
    'allerg\\w*',
    'intoleran\\w*',
    'medic\\w*',
    'pills?',
    'tablets?',
    'insulin',
    'inhaler',
    'doses?',
    'treatment',
    'therap\\w*',
    'surger\\w*',
    'operation',
    'hospital',
    'clinic',
    'doctor',
    'nurse',
    'dentist',
    'diabet\\w*',
    'asthma\\w*',
    'cancer',
    'tumou?r',
    'epilep\\w*',
    'seizures?',
    'migraines?',
    'depress\\w*',
    'anxi\\w*',
    'panic',
    'autis\\w*',
    'adhd',
    'bipolar',
    'hiv',
    'aids',
    'hepatitis',
    'lupus',
    'arthritis',
    'dementia',
    'alzheimer\\w*',
    'parkinson\\w*',
    'stroke',
    'heart',
    'blood pressure',
    'cholesterol',
    'kidneys?',
    'liver',
    'lungs?',
    'thyroid',
    'pregnan\\w*',
    'miscarr\\w*',
    'period',
    'fertil\\w*',
    'ivf',
    'addict\\w*',
    'sober',
    'alcoholi\\w*',
    'pain',
    'hurts?',
    'injur\\w*',
    'disab\\w*',
    'wheelchair',
    'usher',
    'cochlear',
    'gluten',
    'lactose',
    'coeliac',
    'celiac',
    'nuts?',
    'peanuts?',
    'penicillin',
    "can(?:not|[’']?t) (?:eat|drink|have|take|digest)",
  ].join('|')})\b`,
  'i',
)
const MONEY =
  /\b(?:salary|wages?|income|earn(?:s|ings)?|debts?|owes?|loans?|mortgage|bank(?:rupt\w*)?|savings|rent|benefits|taxe?s?|broke|iban|account number|overdraft|credit)\b|[$€£₦]\s?\d/i
const INTIMATE =
  /\b(?:divorc\w*|affair|cheat\w*|gay|lesbian|bisexual|trans(?:gender)?|sex\w*|asylum|visa|undocumented|arrest\w*|prison|jail|court|police|lawsuit|abus\w*|secret(?:ly)?|surprise|confiden\w*|between us|nobody knows|don[’']?t tell)\b/i
/** "You have lupus", with nothing in front of it, is most often an illness that no list has. "You have a dog" isn't. */
const HAS_IT =
  /\byou(?:[’']ve got|[’']ve| have| suffer from| live with) (?!(?:a|an|the|your|two|three|four|five|six|\d+|many|some|no|lots|plenty|to|been|never|always)\b)[\p{L}-]+[.!]?$/iu
export const isHealth = (line: string) => HEALTH.test(line) || HAS_IT.test(line)
/** What somebody beside them shouldn't see by chance. These lists can only make Kakite more careful: a line that isn't on them is only shown where all the others are too. */
export const isClose = (line: string) => isHealth(line) || MONEY.test(line) || INTIMATE.test(line)

/** They said it's to be remembered. Health, money and what's between people is only kept then. */
export const SAYS_REMEMBER =
  /\b(?:remember|don[’']?t (?:ever )?forget|do not forget|never forget|keep in mind|for the future|from now on|write (?:it|that|this) down)\b/i

/* ---------- until when ---------- */

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]
const COUNTS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  couple: 2,
}
const A_DAY_MS = 86_400_000,
  IN_A_WEEK = 7
const NTH = String.raw`(\d{1,2})(?:st|nd|rd|th)?`,
  ITS_MONTH = `(${MONTHS.map((month) => `${month}|${month.slice(0, 3)}`).join('|')})`
const UNTIL = String.raw`(?:up )?(?:until|till|’til|'til|through)`
const LASTS = new RegExp(
  String.raw`,?\s*\b(?:${UNTIL} (?:the )?(?:${NTH}(?: of)? ${ITS_MONTH}|${ITS_MONTH}\.? ${NTH}|${NTH}|(tomorrow|today|tonight|${WEEKDAYS.join('|')})|end of (?:the |this )?(week|month|year))|(?:for (?:the next |another )?(\d{1,2}|${Object.keys(COUNTS).join('|')})(?: of)? (day|week|month)s?)|(today|tonight|this (?:week|month|year)))\b(?:,? (\d{4})\b)?(?: (?:morning|afternoon|evening|night))?`,
  'i',
)
/** It says that it ends, and nobody here can say when. */
const ENDS_SOMEHOW = new RegExp(
  String.raw`\b(?:${UNTIL}|as long as|for now|at the moment|tomorrow|next (?:week|month|year)|this (?:weekend|summer|winter|spring|autumn|fall))\b`,
  'i',
)
type Day = { y: number; m: number; d: number }
const dayOf = (at: Date, zone: string): Day => {
  const [y, m, d] = dayThere(at, zone).split('-').map(Number) as [number, number, number]
  return { y, m, d }
}
const later = ({ y, m, d }: Day, days: number): Day => {
  const to = new Date(Date.UTC(y, m - 1, d) + days * A_DAY_MS)
  return { y: to.getUTCFullYear(), m: to.getUTCMonth() + 1, d: to.getUTCDate() }
}
const lastOf = (y: number, m: number): Day => {
  const to = new Date(Date.UTC(y, m, 0))
  return { y: to.getUTCFullYear(), m: to.getUTCMonth() + 1, d: to.getUTCDate() }
}
const isReal = ({ y, m, d }: Day) => {
  const is = new Date(Date.UTC(y, m - 1, d))
  return is.getUTCMonth() === m - 1 && is.getUTCDate() === d
}
const isBefore = (a: Day, b: Day) => a.y * 10_000 + a.m * 100 + a.d < b.y * 10_000 + b.m * 100 + b.d
const two = (one: number) => String(one).padStart(2, '0')
const capital = (words: string) => words.charAt(0).toLocaleUpperCase() + words.slice(1)

/** "Until the 3rd" is until the end of that day, where they are. The words get the real day, because "until Friday" says nothing next week. */
export function untilIn(
  words: string,
  now: Date,
  zone: string,
): { until: string; words: string } | 'no idea' | undefined {
  const found = LASTS.exec(words)
  if (!found) return ENDS_SOMEHOW.test(words) ? 'no idea' : undefined
  const [all, d1, m1, m2, d2, d3, near, endOf, count, unit, during, year] = found,
    today = dayOf(now, zone)
  const monthOf = (name: string) => MONTHS.findIndex((month) => month.startsWith(name.toLowerCase())) + 1
  const day = ((): Day | undefined => {
    const its = d1 ?? d2,
      month = m1 ?? m2
    if (year) return its && month ? { y: Number(year), m: monthOf(month), d: Number(its) } : undefined
    if (its && month) {
      const same = { y: today.y, m: monthOf(month), d: Number(its) }
      return isBefore(same, today) ? { ...same, y: same.y + 1 } : same
    }
    if (d3) {
      const same = { ...today, d: Number(d3) }
      return isBefore(same, today)
        ? { y: today.m === 12 ? today.y + 1 : today.y, m: (today.m % 12) + 1, d: Number(d3) }
        : same
    }
    const end = endOf ?? during?.replace(/^this /i, ''),
      weekday = new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay()
    if (near) {
      const is = near.toLowerCase(),
        at = WEEKDAYS.indexOf(is)
      return is === 'tomorrow'
        ? later(today, 1)
        : at < 0
          ? today
          : later(today, (at - weekday + IN_A_WEEK) % IN_A_WEEK || IN_A_WEEK)
    }
    if (end) {
      const is = end.toLowerCase()
      return is === 'week'
        ? later(today, (IN_A_WEEK - weekday) % IN_A_WEEK)
        : is === 'month'
          ? lastOf(today.y, today.m)
          : is === 'year'
            ? { y: today.y, m: 12, d: 31 }
            : today
    }
    const many = COUNTS[count!.toLowerCase()] ?? Number(count)
    if (unit!.toLowerCase() !== 'month') return later(today, many * (unit!.toLowerCase() === 'week' ? IN_A_WEEK : 1))
    const to = lastOf(today.y, today.m + many)
    return { ...to, d: Math.min(to.d, today.d) }
  })()
  const until = day && isReal(day) ? momentThere(`${day.y}-${two(day.m)}-${two(day.d)}T23:59`, zone) : undefined
  if (!until || !day) return 'no idea'
  const says = `until ${day.d} ${capital(MONTHS[day.m - 1]!)}${!year && (day.y === today.y || (day.y === today.y + 1 && day.m < today.m)) ? '' : ` ${day.y}`}`
  return {
    until: until.toISOString(),
    words: `${words.slice(0, found.index)} ${says}${words.slice(found.index + all.length)}`
      .replaceAll(/\s+/g, ' ')
      .trim(),
  }
}
export const isOver = ({ until }: Pick<Body<'fact'>, 'until'>, now = Date.now()) =>
  until !== undefined && Date.parse(until) < now

/* ---------- a sentence of theirs, as a line ---------- */

const TO_YOU: [RegExp, string][] = [
  [/\bI am\b/g, 'you are'],
  [/\bI[’']m\b/g, 'you’re'],
  [/\bI was\b/g, 'you were'],
  [/\bI[’']ve\b/g, 'you’ve'],
  [/\bI[’']d\b/g, 'you’d'],
  [/\bI[’']ll\b/g, 'you’ll'],
  [/\bam I\b/gi, 'are you'],
  [/\bI\b/g, 'you'],
  [/\b(?:me|us)\b/gi, 'you'],
  [/\b(?:my|our)\b/gi, 'your'],
  [/\b(?:mine|ours)\b/gi, 'yours'],
  [/\bmyself\b/gi, 'yourself'],
  [/\bourselves\b/gi, 'yourselves'],
  [/\bwe[’']re\b/gi, 'you’re'],
  [/\bwe[’']ve\b/gi, 'you’ve'],
  [/\bwe\b/gi, 'you'],
]
/** "I can't eat nuts" is "You can't eat nuts." */
export const asLine = (said: string) => {
  const line = TO_YOU.reduce(
    (now, [is, to]) => now.replaceAll(is, to),
    said.trim().replace(/[\s.!,;]+$/, ''),
  ).replaceAll("'", '’')
  return line ? `${capital(line)}.` : ''
}

const KIN =
  'mum|mom|mommy|mummy|mama|mother|dad|daddy|papa|father|grandma|granny|nana|grandmother|grandpa|granddad|grandad|grandfather|aunt(?:ie|y)?|uncle|sister|brother|sis|bro|son|daughter|wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?|cousin|niece|nephew|boss|manager|landlord|landlady|teacher|neighbou?r|roommate|flatmate|interpreter|doctor|dentist|lawyer|accountant|plumber|colleague|coach|babysitter|mother-in-law|father-in-law|best friend'
/** Called like that by themselves, and never with "your" in front: "Mum". */
const LIKE_A_NAME =
  /^(?:mum|mom|mommy|mummy|mama|dad|daddy|papa|grandma|granny|nana|grandpa|granddad|grandad|auntie|aunty)$/i
const IS_KIN = new RegExp(`^(?:my |our |your )?(?:(?:big|little|older|younger|new|old) )?(?:${KIN})$`, 'i')
/** "my dad" and "Dad" are one, and so are "my landlord" and "Your landlord". */
export const bareCalled = (called: string) => bareName(called).replace(/^(?:my|our|your) /, '')
export function calledAs(called: string) {
  const its = called.trim().replace(/^(?:my|our|your)\s+/i, ''),
    isOurs = its !== called.trim() && /^\p{Ll}/u.test(its)
  return LIKE_A_NAME.test(its)
    ? capital(its.toLowerCase())
    : isOurs || IS_KIN.test(its)
      ? `Your ${IS_KIN.test(its) ? its.toLowerCase() : its}`
      : capital(its)
}

/** What somebody is to them, and no name that could be spelled wrong. */
export const isKin = (words: string) => /^your /i.test(words) || IS_KIN.test(bareCalled(words))
/** "Tell my dad I'm late": the word for whoever it goes to, when nobody else said it. Only at the beginning, because "tell her that my dad is ill" is about him and not for him. */
const TO_KIN = new RegExp(
  String.raw`^(?:(?:please|can you|could you|kakite)[,\s]+)*(?:tell|ask|email|e-mail|text|message|write(?: to)?|send|invite|remind|thank|answer|reply to|call)\s+((?:(?:my|our)\s+)?(?:${KIN}))\b(?!['’]s?\b)`,
  'gimu',
)
export function kinAsked(said: string): string | undefined {
  const all = [...new Set([...said.matchAll(TO_KIN)].map(([, one = '']) => bareCalled(one)))]
  return all.length === 1 ? [...said.matchAll(TO_KIN)][0]![1] : undefined
}
const NOBODY =
  /^(?:he|him|his|she|her|hers|they|them|theirs?|it|you|me|myself|i|we|us|one|ones|who|whoever|every ?(?:body|one)|some ?(?:body|one)|any ?(?:body|one)|no ?(?:body|one)|all|both|others?|people|person|guys?|man|woman|sender|this|that|these|those)$/i
/** A word that's always for the same one: "Dad", "my boss", "Grandma". "The seller" and "him" are somebody else each time. */
export const isLasting = (word: string, said: string) =>
  !NOBODY.test(bareName(word)) &&
  !/^(?:the|an?|this|that|these|those|his|her|their)\s/i.test(word.trim()) &&
  !new RegExp(
    String.raw`\b(?:the|an?|this|that|these|those|his|her|their) ${bareName(word).replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}\b`,
    'i',
  ).test(bareName(said))

/** These begin with a capital too, and say what somebody is, not who. A list that only sends more of them to somebody who can think. */
const WHAT_THEY_ARE =
  /(?:ian|ean|ish|ese|ench|utch|ist|ic|i)$|^(?:deaf|hard|jewish|muslim|german|roman|american|african|european|asian|mexican|swiss|czech|greek|thai|kurdish|welsh|scots|igbo|yoruba|hausa|leo|aries|virgo|libra|aquarius|pisces|taurus|gemini|cancer|scorpio|capricorn|back|here|home|sick|ill|dead|retired)$/i
const A_NAME = String.raw`\p{Lu}[\p{L}\p{M}'’-]+(?: \p{Lu}[\p{L}\p{M}'’-]+){0,3}`,
  WHO = String.raw`(?:(?:[Mm]y|[Oo]ur) )?(?:${KIN}|${KIN.split('|').map(capital).join('|')})|${A_NAME}`
const PLEASE = String.raw`^(?:(?:hey|hi|ok(?:ay)?|kakite|please|can you|could you|will you|just|always|and|also)[,\s]+)*`
/** "Remember to call" is a job, and "remember when we met?" is for somebody. So a whole sentence has to come after it. */
const KEEPS = new RegExp(
  String.raw`${PLEASE}(?:(?:always )?remember|don[’']?t (?:ever )?forget|do not forget|never forget|keep in mind|make a note)(?: this| for (?:me|later|next time))?[:,]?(?: that)?[:,]?\s+(?!to\b|when\b|how\b|what\b|where\b|who\b|why\b|if\b|the\b|this\b|it\b|that\b|about\b|me\b|us\b)(.+)$`,
  'iu',
)
const IS_WHO = new RegExp(
  String.raw`^(${WHO}) (?:is|=)( called| named)? (${A_NAME})(?:(?:,| and|\.|;)*\s+(?:and )?(?:we|I) (?:use|write|text|talk|message|chat)(?: (?:each other|to (?:him|her|them)|with (?:him|her|them)))?(?: (?:on|in|by|with|over|through))?|,? on|,? in|,? by)?(?: (${A_NAME}|e-?mail|text|sms))?[.!]*$`,
  'u',
)
const ABOUT_ME = /^(?:I|I[’']\w+|my|we|we[’']\w+|our|mine)\b/i,
  ABOUT_SOMEBODY = new RegExp(String.raw`^(${WHO})\s+(?!and\b)\p{Ll}`, 'u')
/** A text of theirs belongs under its name, where OpenAI never sees what's in it. */
const A_TEXT_OF_THEIRS =
  /^(?:my|our) (?:\p{L}+ )?(?:address|phone|number|phone number|e-?mail|postcode|zip code|iban|account number)\b.* (?:is|:)/iu
const QUIET = new RegExp(
  String.raw`${PLEASE}(?:never(?: ever)? bring up|(?:don[’']?t|do not)(?: ever)? bring up|stop bringing up)\s+(.+?)(?: (?:again|any ?more|ever|with me|to me))*[.!]*$`,
  'iu',
)
const LOUD = new RegExp(
  String.raw`${PLEASE}you (?:can|may) (?:bring up|mention)\s+(.+?)(?: (?:again|now|with me|to me))*[.!]*$`,
  'iu',
)
const FORGETS = new RegExp(
  String.raw`${PLEASE}forget (?:about )?(?:what you know about )?(.+?)(?: again| please)*[.!]*$`,
  'iu',
)
const THAT = /^(?:that|it|this|that one|this one|what you just (?:learned|remembered))$/i,
  EVERYTHING =
    /^(?:(?:everything|all)(?: of it)?(?: (?:that )?you(?:’ve|'ve| have)? (?:know|knew|remember|remembered|have|learned|learnt|kept))?(?: (?:about|of) (?:me|myself))?|me|(?:all )?my memor(?:y|ies))$/i
const HOW_COME = new RegExp(
  String.raw`${PLEASE}(?:how (?:did|do|can|could) you (?:know|remember)(?: (?:that|this|it|him|her|them|who (?:that|he|she|it) is))?|where did you (?:get|take) (?:that|this|it|him|her)(?: from)?|who told you(?: that)?|why (?:him|her|them|this one|that one))[?.!]*$`,
  'iu',
)

export type Told =
  | { is: 'fact'; words: string; about?: string; until?: string }
  | { is: 'person'; called: string; name: string; app?: string }
  | { is: 'secret' }
  /** Theirs to say, once they've read what goes. */
  | { is: 'forget'; what: 'that' | 'everything' | { called: string } | { line: string } }
  | { is: 'quiet' | 'loud'; called: string }
  | { is: 'how' }

const whom = (called: string) => called.replace(/^the\s+/i, '')
/** What a sentence says by itself about what's remembered, so that nobody has to think about it: it works without internet too. Nothing, when it could be anything else. `about`: something of ours lies in front of them, so "forget that" and "how did you know that?" are about it. */
/** Check before a note or a retry can reach device storage. */
export const refusesMemory = (said: string) => {
  const words = said.trim().replaceAll(/\s+/g, ' ')
  return isSecret(words) && (SAYS_REMEMBER.test(words) || KEEPS.test(words))
}

export function toldToKeep(
  said: string,
  {
    now = new Date(),
    zone,
    isAbout = false,
    knows = () => false,
  }: {
    now?: Date
    zone: string
    isAbout?: boolean
    /** Somebody it remembers by that name. */ knows?: (called: string) => boolean
  },
): Told | undefined {
  const words = said.trim().replaceAll(/\s+/g, ' ')
  if (isAbout && HOW_COME.test(words)) return { is: 'how' }
  for (const [is, how] of [
    ['quiet', QUIET],
    ['loud', LOUD],
  ] as const) {
    const called = how.exec(words)?.[1]
    if (called && called.length <= MOST_NAME && !THAT.test(called)) return { is, called: calledAs(whom(called)) }
  }
  const what = FORGETS.exec(words)?.[1]
  if (what) {
    if (EVERYTHING.test(what)) return { is: 'forget', what: 'everything' }
    if (THAT.test(what)) return isAbout ? { is: 'forget', what: 'that' } : undefined
    if (/^that /i.test(what)) return { is: 'forget', what: { line: asLine(what.replace(/^that /i, '')) } }
    return knows(what) ? { is: 'forget', what: { called: calledAs(whom(what)) } } : undefined
  }
  const rest = KEEPS.exec(words)?.[1]
  // Asked for by its name, there's nothing in it yet: "Remember my password."
  if (refusesMemory(words)) return { is: 'secret' }
  if (!rest || rest.includes('?')) return undefined
  if (isSecret(rest)) return { is: 'secret' }
  if (A_TEXT_OF_THEIRS.test(rest)) return undefined
  const [, called = '', saysCalled, name = '', app] = IS_WHO.exec(rest) ?? []
  // "Dad is Swiss" says what Dad is. One word that could be either goes to somebody who can think.
  if (called && name && (saysCalled || app || name.includes(' ') || !WHAT_THEY_ARE.test(name)))
    return { is: 'person', called: calledAs(called), name, ...(app && { app: /^e-?mail$/i.test(app) ? 'Email' : app }) }
  if (called) return undefined
  const about = ABOUT_ME.test(rest) ? undefined : ABOUT_SOMEBODY.exec(rest)?.[1]
  if (!ABOUT_ME.test(rest) && !about) return undefined
  const ends = untilIn(rest, now, zone)
  if (ends === 'no idea') return undefined
  const line = asLine(ends?.words ?? rest)
  // "Your my X" and whole stories are for somebody who can think.
  return line.length <= MOST_FACT && !/[.!?;]\s+\S/.test(line.slice(0, -1))
    ? { is: 'fact', words: line, ...(about && { about: calledAs(about) }), ...(ends && { until: ends.until }) }
    : undefined
}

/** How often is a habit: once isn't who they are. Guess. */
export const OFTEN = 3,
  OFTEN_WITHIN_MS = 14 * A_DAY_MS
const WISH = (one: string) =>
  new RegExp(
    String.raw`^(?:(?:please|make (?:it|this|that)|a (?:bit|little)|much|even|way|more|be|keep it|no|sound)[,\s]+)*(?:${one})(?: please)?$`,
  )
const WISHES: { topic: string; id: string; is: RegExp; line: string }[] = [
  {
    topic: 'length',
    id: 'short',
    is: WISH('short|shorter|briefer|brief|too long|(?:not so|less) long'),
    line: 'You like short messages.',
  },
  { topic: 'length', id: 'long', is: WISH('long|longer|detailed|detail|too short'), line: 'You like longer messages.' },
  {
    topic: 'sound',
    id: 'warm',
    is: WISH('kind|kinder|nice|nicer|warm|warmer|friendly|friendlier|too cold'),
    line: 'You like it warm.',
  },
  { topic: 'sound', id: 'formal', is: WISH('formal|polite|politer|professional'), line: 'You like it polite.' },
  {
    topic: 'sound',
    id: 'casual',
    is: WISH('casual|relaxed|too (?:formal|stiff|polite)|(?:less|not so|not) (?:formal|stiff|polite)'),
    line: 'You like it relaxed.',
  },
  {
    topic: 'words',
    id: 'plain',
    is: WISH(
      'simple|simpler|easy|easier|plain|plainer|too (?:hard|difficult|complicated)|less (?:hard|difficult|complicated)',
    ),
    line: 'You like plain words.',
  },
]
/** "Shorter", "a bit shorter, please": the same wish, as something to count. */
export const wishIn = (said: string) => {
  const bare = bareName(said),
    found = WISHES.findLast(({ is }) => is.test(bare))
  return found && { topic: found.topic, id: found.id, line: found.line }
}

/* ---------- which of it a request can need ---------- */

const NO_NAMES = new Set(['your', 'my', 'our', 'the', 'mr', 'mrs', 'ms', 'dr', 'miss', 'sir', 'aunt', 'uncle'])
const partsOf = (name: string) =>
  bareName(name)
    .split(' ')
    .filter((part) => part.length > 1 && !NO_NAMES.has(part))
const isIn = (part: string, there: string) => ` ${there} `.includes(` ${part} `) || ` ${there} `.includes(` ${part}s `)
/** They say this person's name, or the word they have for them. "Sam" is meant by "Sam", and both Sams are then. */
export function isNamed({ words, body: { name = '' } }: Pick<Person, 'words' | 'body'>, said: string) {
  const there = nameText(said)
  return namesOf(words, name).some((one) => isIn(one, there))
}
const nameText = (words: string) =>
  bareName(words.replaceAll(/['’]s\b/gi, '').replaceAll(/[^\p{L}\p{M}\p{N}'’-]+|[–—/]+/gu, ' '))
const namesOf = (words: string, name: string) => {
  const called = bareCalled(words)
  return [
    called,
    bareName(name),
    ...(IS_KIN.test(called) ? [] : partsOf(words).slice(0, 1)),
    ...partsOf(name).slice(0, 1),
  ].filter(Boolean)
}
// Index private names once per request. Including full names preserves
// titles and kinship terms as well as the first-name and possessive rules.
function mentionsClosed(closed: readonly Person[]) {
  const names = new Map<string, Set<string>>()
  for (const { words, body } of closed)
    for (const key of namesOf(words, body.name ?? '')) {
      const first = key.split(' ')[0]!
      if (!names.has(first)) names.set(first, new Set())
      names.get(first)!.add(key)
    }
  return (words: string) => {
    if (!names.size) return false
    const line = nameText(words)
    for (const part of line.split(' ')) {
      for (const key of part.endsWith('s') ? [part, part.slice(0, -1)] : [part]) {
        const candidates = names.get(key)
        if (candidates) for (const name of candidates) if (isIn(name, line)) return true
      }
    }
    return false
  }
}
const LONG_ENOUGH = 4
/** How many letters are different, and never more than one: "Gozi" and "Ngozi". */
function isOneOff(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false
  const [short, long] = a.length <= b.length ? [a, b] : [b, a],
    from = [...short].findIndex((letter, i) => letter !== long[i]),
    at = from < 0 ? short.length : from
  return short.slice(at + (short.length === long.length ? 1 : 0)) === long.slice(at + 1)
}
/** Spelled with the fingers, a name can come out one letter wrong. Then it may have been this one. */
export function isNearlyNamed(person: Pick<Person, 'words' | 'body'>, said: string) {
  const names = [...partsOf(person.words).slice(0, 1), ...partsOf(person.body.name ?? '').slice(0, 1)].filter(
    (part) => part.length >= LONG_ENOUGH,
  )
  const there = [...said.matchAll(/\p{Lu}[\p{L}\p{M}]+/gu)]
    .map(([word]) => bareName(word))
    .filter((word) => word.length >= LONG_ENOUGH)
  return !isNamed(person, said) && names.some((name) => there.some((word) => isOneOff(name, word)))
}

/** So many lines go along with one request. The newest, when there are more. */
const MOST_ALONG = 60
export type Along = {
  people: (Person & { isNearly?: true })[]
  /** How they like it. */ how: Fact[]
  /** What's true about them now. */ facts: Fact[]
}
/** What goes along with a request: whoever they name, how they like it, and what's true about them. Nothing they closed, unless they name it themselves. Nothing that's over. The newest first. */
export function alongWith<T extends Kept>(
  all: readonly T[],
  said: string,
  now = Date.now(),
): Along & { available: T[] } {
  // A modal “May I” is not a request about a person called May.
  const namesInRequest = said.replace(/^\s*(?:may|will|can)\s+(?:i|you|we|they|he|she)\b/i, '')
  const named = (one: Person) => isNamed(one, one.body.quiet ? namesInRequest : said)
  const everybody = all.filter(isPerson),
    people = everybody.flatMap((one) =>
      named(one) ? [one] : !one.body.quiet && isNearlyNamed(one, said) ? [{ ...one, isNearly: true as const }] : [],
    )
  // "Never bring up Tom" also closes "Tom owes you money", wherever that stands.
  const closed = everybody.filter(({ body }) => body.quiet).filter((one) => !named(one))
  const blocked = mentionsClosed(closed),
    privateIds = new Set(closed.map((one) => one.id))
  // Search terms from the model cannot reopen a private line. Only the
  // person's own request can do that. Apply this before either result limit.
  const available = all.filter((one) => {
    if (isPerson(one)) return !privateIds.has(one.id)
    if (!isFact(one)) return false
    const { words, body } = one
    return !isOver(body, now) && !blocked(`${words} ${body.about ?? ''}`) && (!body.quiet || isSaidIn(words, said))
  })
  const lines = available.filter(isFact)
  const isAboutOne = ({ about }: Body<'fact'>) =>
    !about ||
    people.some((one) => bareCalled(one.words) === bareCalled(about)) ||
    isNamed({ words: about, body: { from: NOWHERE } }, said)
  return {
    available,
    people: people.slice(0, MOST_ALONG),
    how: lines.filter(({ body }) => body.isHow && isAboutOne(body)).slice(0, MOST_ALONG),
    facts: lines.filter(({ body }) => !body.isHow && isAboutOne(body)).slice(0, MOST_ALONG),
  }
}
const NOWHERE: From = { at: '', by: 'sent' }

/* ---------- which words tell something ---------- */

/** Too common to tell anything about somebody. */
const COMMON = new Set(
  'a an the this that these those there here is are was were be been being am do does did done have has had having can could will would shall should may might must need want wants like likes love prefer prefers to of in on at for from with without by about as into over under up down out off and or but so if then than when while because until till not no never nothing none always often usually sometimes only also too very really much many more most less some any all every each both one ones thing things day days time times now still again just it its i me my mine you your yours yourself we us our he him his she her hers they them their who whom what which where how why please kakite remember forget keep mind say says said tell tells told ask get got go goes going make makes made take takes use uses put know knows think bring stop work works live lives good well new old people person way ways lot let lets come comes don doesn didn isn aren wasn weren won couldn shouldn wouldn haven hasn hadn mustn saying'.split(
    ' ',
  ),
)
const stem = (word: string) => word.replace(/(?<=\p{L}{3})(?:ings?|ed|es|s|e|y|ies)$/u, '')
const tellingIn = (words: string) =>
  bareName(words.replaceAll(/['’](?:s|re|ve|ll|d|m|t)\b/g, ' '))
    .split(' ')
    .filter((word) => word && !COMMON.has(word) && (word.length > 2 || /\d/.test(word)))
    .map(stem)
/** Most of what a line tells is in there too. */
const isSaidIn = (line: string, said: string) => {
  const its = tellingIn(line),
    there = new Set(tellingIn(said))
  return its.length > 0 && its.filter((word) => there.has(word)).length * 2 > its.length
}
/** "Stop saying sorry" is a "don't" too. */
const saysNot = (words: string) => hasNot(words) || /\bstop\b/i.test(words)
/** "Does she say yes to everything?" tells nothing. "Can you remember that I can't eat nuts?" does. */
const toldIn = (said: string) =>
  said
    .split(/(?<=[.!?\n])\s*/)
    .filter((one) => !one.trimEnd().endsWith('?') || SAYS_REMEMBER.test(one))
    .join(' ')
/** Everything a line tells was signed or typed by them. Somebody else's email can't put a word of its own into it. The day it ends is worked out by us, so that's left out. */
export function isTheirOwn(line: string, all: string) {
  const said = toldIn(all),
    its = line.replace(/\buntil \d{1,2} \p{Lu}\p{L}+(?: \d{4})?/u, ''),
    as = asLine(said),
    there = new Set([...tellingIn(as), ...tellingIn(said)])
  const added = factsChanged(as, its).added.filter((one) => one !== 'not'),
    names = namesChanged(as, its).added.filter((name) => !there.has(stem(bareName(name))))
  return (
    tellingIn(its).every((word) => there.has(word)) && !added.length && !names.length && saysNot(its) === saysNot(as)
  )
}
/** What only the memory knew, and now stands in these words. `given`: all they said for this, and what it answers. In a letter it's theirs to say, and in an answer it's where that's from. */
export function broughtUp<T extends Pick<Fact, 'words' | 'body'>>(
  text: string,
  given: string,
  lines: readonly T[],
): T[] {
  const there = new Set(tellingIn(text)),
    known = new Set(tellingIn(given))
  return lines.filter(({ words, body }) => {
    if (body.isHow) return false
    const its = [...new Set(tellingIn(words))].filter((word) => !known.has(word)),
      found = its.filter((word) => there.has(word)),
      names = new Set(factsIn(`So ${words}`).map((one) => stem(bareName(one))))
    return found.length > 0 && (found.some((word) => names.has(word) || isClose(word)) || found.length * 2 > its.length)
  })
}

/* ---------- the words people see ---------- */

/** Where they were reached. With nothing but an address, that's what stands where the name would be. */
export const addressOf = ({ name, address }: Reader) =>
  address ?? (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(name) ? name : undefined)
const isEmail = (place: Place) => place.address?.includes('@') === true
/** For whoever thinks: "dad@example.com in Gmail, from Work". */
export const whereIn = ({ app, account, address, called }: Place) =>
  `${address ? `${address} in ` : called ? `"${called}" in ` : ''}${app}${account ? `, from ${account}` : ''}`
/** Three times "shorter" is a habit, and no reason to lose what matters. */
export const SHORT_KEEPS = 'Short never leaves out a day, a sum, a "not", or that something can\'t be taken back.'
const whereAt = (place: Place) => (isEmail(place) || place.app === 'Email' ? 'by email' : `on ${place.app}`)
/** "Dad is Peter Weber, by email." Written to somewhere else for the first time: "Dad is on Telegram now." */
export function lineOf({ kind, words, body }: Pick<Thing, 'kind' | 'words' | 'body'>): string {
  if (kind !== 'person') return words
  const { name, at = [], quiet } = body as Body<'person'>,
    [place] = at
  if (quiet && !name && !place) return `I never bring up ${inside(words)}.`
  if (place && at.length > 1 && place.times <= 1)
    return isEmail(place)
      ? `You write to ${inside(words)} at ${place.address} now.`
      : `${words} is on ${place.app} now.`
  return `${words}${name ? ` is ${name}` : ''}${place ? `, ${whereAt(place)}` : ''}.`
}
/** One line for one thing they asked, however many are new: "Dad is Peter Weber, and Ada is Ada Obi." */
export function linesTogether(all: readonly Pick<Thing, 'kind' | 'words' | 'body'>[]) {
  const [first, ...rest] = all
  if (!first) return ''
  if (!rest.length) return lineOf(first)
  const says = all.map((one) =>
    one.kind === 'person'
      ? `${one.words}${(one.body as Body<'person'>).name ? ` is ${(one.body as Body<'person'>).name}` : ''}`
      : lineOf(one).replace(/\.$/, ''),
  )
  return `${says.slice(0, -1).join(', ')}, and ${says.at(-1)}.`
}
/** "on 28 December", and "today" for today. */
export function dayIn(at: string, now = new Date(), zone?: string) {
  const day = (one: Date) =>
      new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', ...(zone && { timeZone: zone }) }).format(one),
    was = new Date(at)
  if (day(was) === day(now)) return 'today'
  if (day(was) === day(new Date(now.getTime() - A_DAY_MS))) return 'yesterday'
  return `on ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', ...(day(was).slice(0, 4) !== day(now).slice(0, 4) && now.getTime() - was.getTime() > 300 * A_DAY_MS && { year: 'numeric' }), ...(zone && { timeZone: zone }) }).format(was)}`
}
/** Where a line is from: "You signed it on 12 December." */
export function fromOf({ kind, words, body }: Pick<Thing, 'kind' | 'words' | 'body'>, now = new Date(), zone?: string) {
  const { from, at: [place] = [] } = body as Body<'person'>,
    day = dayIn(from.by === 'sent' && place ? place.last : from.at, now, zone)
  if (from.by === 'sent') return `You wrote to ${kind === 'person' ? inside(words) : 'them'} ${day}.`
  return from.by === 'often'
    ? `You asked for it ${OFTEN} times, last ${day}.`
    : `You ${from.by === 'signed' ? 'signed' : 'wrote'} it ${day}.`
}

/* ---------- making them ---------- */

const cut = (said: string) => said.trim().slice(0, MOST_FACT)
export const newFact = (words: string, body: Body<'fact'>): Change =>
  newThing('fact', words, {
    ...body,
    ...(isClose(words) && { close: true as const }),
    from: { ...body.from, ...(body.from.said && { said: cut(body.from.said) }) },
  })
export const newPerson = (words: string, body: Body<'person'>): Change =>
  newThing('person', words.slice(0, MOST_NAME), {
    ...body,
    from: { ...body.from, ...(body.from.said && { said: cut(body.from.said) }) },
  })

/** Both lie there already, or one like it. "You're in Lisbon" and "You're in Rome": the newer one is true. */
export const isSameLine = (a: string, b: string) => bareName(a) === bareName(b)
export const isSamePerson = (called: string, { words, body: { name } }: Pick<Person, 'words' | 'body'>) =>
  bareCalled(words) === bareCalled(called) || (name !== undefined && bareName(name) === bareName(called))

/* ---------- told something, on a device or by way of the brain. `all`: every line there is now ---------- */

const lines = (all: readonly Change[]) => all.filter(({ gone }) => !gone)
/** "Mum is Ngozi, we use WhatsApp." */
export function tellPerson(
  all: readonly Change[],
  { called, name, app }: { called: string; name?: string | undefined; app?: string | undefined },
  from: From,
): Change {
  const had = lines(all)
      .filter(isPerson)
      .find((one) => isSamePerson(called, one)),
    its = name?.trim().slice(0, MOST_NAME),
    place: Place | undefined = app
      ? { app, ...(its && app !== 'Email' && { called: its }), times: 0, last: from.at }
      : undefined
  if (!had)
    return newPerson(calledAs(called), {
      ...(its && bareName(its) !== bareCalled(called) && { name: its }),
      ...(place && { at: [place] }),
      from,
    })
  // Somebody else is that now: the places of the one before go with them.
  const { at = [], was: _, ...body } = had.body,
    isAnother = Boolean(its && body.name && bareName(its) !== bareName(body.name)),
    stays = isAnother ? [] : at,
    there = place && stays.find((one) => one.app === place.app),
    top = there ?? place
  const now = [...(top ? [top] : []), ...stays.filter((one) => one !== there)].slice(0, MOST_PLACES)
  return nextOf(had, {
    body: {
      ...body,
      ...(its && bareName(its) !== bareCalled(had.words) && { name: its }),
      ...(now.length && { at: now }),
      from,
    },
  })
}
/** "You're in Lisbon" and "You're in Rome", "Your sister lives in Porto" and "Your sister lives in Oslo": only one of them can be true now. */
const WHERE_SOMEBODY_IS = /^(.{1,60}?(?:[’']re|[’']s| are| is| live| lives) in) /iu,
  whereSaid = (line: string) =>
    WHERE_SOMEBODY_IS.exec(line)?.[1]
      ?.toLowerCase()
      .replaceAll(/ are\b|[’']re\b/g, ' are')
/** The new line takes the old one's place, and never stands beside it. */
export function tellFact(
  all: readonly Change[],
  {
    words,
    about,
    until,
    isHow,
    topic,
    insteadOf,
  }: {
    words: string
    about?: string | undefined
    until?: string | undefined
    isHow?: boolean | undefined
    topic?: string | undefined
    insteadOf?: string | undefined
  },
  from: From,
): Change {
  const where = whereSaid(words),
    had = lines(all)
      .filter(isFact)
      .find(
        (one) =>
          isSameLine(one.words, words) ||
          (insteadOf && isSameLine(one.words, insteadOf)) ||
          (topic && one.body.topic === topic) ||
          (where && whereSaid(one.words) === where),
      )
  const fresh = newFact(words.slice(0, MOST_FACT), {
    ...(about && { about: calledAs(about).slice(0, MOST_NAME) }),
    ...(isHow && { isHow }),
    ...(topic && { topic }),
    ...(until && { until }),
    from,
  })
  return had
    ? nextOf(had, { words: fresh.words, body: had.body.quiet ? { ...fresh.body, quiet: true } : fresh.body })
    : fresh
}
/** "Never bring up Tom", and "You can bring up Tom". Nothing, when that's how it is. */
export function tellQuiet(all: readonly Change[], called: string, isQuiet: boolean, from: From): Change | undefined {
  const had = lines(all)
    .filter(isPerson)
    .find((one) => isSamePerson(called, one))
  if (!isQuiet) {
    if (!had?.body.quiet) return undefined
    const { quiet: _, ...body } = had.body
    // Somebody it only knew so as not to say a word about them.
    return !body.name && !body.at?.length ? nextOf(had, { words: '', gone: true }) : nextOf(had, { body })
  }
  return had
    ? had.body.quiet
      ? undefined
      : nextOf(had, { body: { ...had.body, quiet: true } })
    : newPerson(calledAs(called), { quiet: true, from })
}
export type ToForget = 'everything' | { called: string } | { line: string }
/** The lines that go. With somebody, also what's known about them. */
export function linesToForget(all: readonly Change[], what: ToForget): Change[] {
  const there = lines(all).filter((one) => isPerson(one) || isFact(one))
  if (what === 'everything') return there
  if ('line' in what) {
    const its = there.filter((one) => isSameLine(lineOf(one), what.line))
    return its.length
      ? its
      : there.filter((one) => isSaidIn(lineOf(one), what.line) && isSaidIn(what.line, lineOf(one)))
  }
  return there.filter((one) =>
    isPerson(one)
      ? isSamePerson(what.called, one)
      : isFact(one) && one.body.about !== undefined && bareCalled(one.body.about) === bareCalled(what.called),
  )
}
export const asForgotten = (all: readonly Change[]) => all.map((one) => nextOf(one, { words: '', gone: true }))
/** Three of them are enough to see what would be lost. */
const SHOWN_BY_NAME = 3
/** It says what's really there: a few of their people and one line of theirs. Never one that somebody beside them shouldn't read. */
export function allOfIt(all: readonly Change[]): { people: string[]; more: number; line?: string; lines: number } {
  const there = linesToForget(all, 'everything'),
    everybody = there.filter(isPerson),
    them = everybody.filter(({ body }) => !body.quiet),
    facts = there.filter(isFact),
    line = facts.find(
      ({ words, body }) =>
        !isOver(body) &&
        !body.close &&
        !body.quiet &&
        !isClose(words) &&
        !everybody.some((one) => one.body.quiet && isNamed(one, `${words} ${body.about ?? ''}`)),
    )
  return {
    people: them.slice(0, SHOWN_BY_NAME).map(({ words }) => words),
    more: Math.max(0, them.length - SHOWN_BY_NAME),
    ...(line && { line: line.words }),
    lines: facts.length,
  }
}
export function askToForgetAll(all: readonly Change[]): string {
  const { people: them, more, line, lines: many } = allOfIt(all),
    who = [...them.map(inside), ...(more ? [`${more} more`] : [])],
    names = who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who.at(-1)}` : (who[0] ?? '')
  const rest = line
    ? `“${line}”${many > 1 ? ` and ${many - 1} more like it` : ''}`
    : many
      ? many > 1
        ? `${many} things about you`
        : 'one thing about you'
      : ''
  return `Shall I forget everything? That’s ${[names && `who ${names} ${who.length > 1 || more ? 'are' : 'is'}`, rest].filter(Boolean).join(', and ')}.`
}
