// "Which evening can you come?" – "Any day but Saturday!": the days somebody can, read by a rule.
// What comes of it is said about somebody else, so every word beside a day has to be one that's known here. "Sunday, if my sister is back" is nothing anybody may count on, and then nothing is said about it.
import type { At } from '../deeds/deed.ts'
import { when } from '../sentence/when/read.ts'
import { dayThere } from '../zones.ts'
import type { Part } from '../sentence/when/words.ts'

/** `can`: these, or any. `not`: these for sure. Somebody who only says when they can't has said nothing about the others. */
export type Days = { can?: 'any' | string[]; not: string[] }
export type Question = {
  words: string
  /** When it went out. */ at: string
}
type Said = { words: string; at: string }

/** "Which evening", "what day", "when can you come?" */
const ASKS_DAY =
    /\b(?:which|what) (?:other |of these )?(?:day|date|evening|night|afternoon|morning)s?\b|\bwhen (?:can|could|would|do|are|is|shall|should|will|works?|suits?)\b/i,
  A_PART = /\b(?:which|what) (evening|night|afternoon|morning)s?\b/i
export const asksWhichDay = (words: string) => ASKS_DAY.test(words)
/** "Which evening", as it stands over their answers. */
export const partAsked = (words: string) => A_PART.exec(words)?.[1]?.toLowerCase() as Part | undefined

const WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day',
  MONTH = '(?:january|february|march|april|may|june|july|august|september|october|november|december)',
  DATE = `(?:${MONTH} (?:the )?\\d{1,2}(?:st|nd|rd|th)?|(?:the )?\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONTH}|the \\d{1,2}(?:st|nd|rd|th))`,
  /** One day, in the ways people write it. */
  A_DAY = new RegExp(
    `\\b(?:(?:this |next )?${WEEKDAY}s?(?:,? (?:the )?(?:${DATE}|\\d{1,2}(?:st|nd|rd|th)))?|${DATE}|today|tonight|tomorrow)\\b`,
    'g',
  ),
  SHORT = /\b(mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\b/g,
  LONG: Record<string, string> = {
    mon: 'monday',
    tue: 'tuesday',
    wed: 'wednesday',
    thu: 'thursday',
    fri: 'friday',
    sat: 'saturday',
    sun: 'sunday',
  }

const AN_HOUR = (digits: string) =>
    String.raw`(?:about |around )?(?:${digits}(?:[:.]\d\d)?|half (?:past )?(?:five|six|seven|eight)|five|six|seven|eight|nine)(?: ?(?:pm|o clock|oclock|h))?`,
  /** At two nobody means the evening. */
  HOUR = AN_HOUR(String.raw`\d{1,2}`),
  AN_EVENING_HOUR = AN_HOUR('(?:[5-9]|1[01]|1[7-9]|2[0-3])'),
  /** They become one letter each, and whatever is left is a word nobody here knows. */
  ANY = new RegExp(
    String.raw`\b(?:any(?: other)? (?:day|date|evening|night|time)|anytime|any|whenever(?: you (?:like|want))?|every (?:day|evening|night)|all week(?: long)?|(?:i )?(?:dont|do not) mind|whatever suits you|you (?:can )?(?:decide|choose|pick))\b`,
    'g',
  ),
  NOT = new RegExp(
    String.raw`\b(?:(?:i )?(?:cant|cannot|can not|couldnt|wont|will not)(?: be able to)?(?: (?:do|make|come|manage))?|(?:im|i am|ill be) (?:not (?:free|available|around|here|there|in)|busy|away|out|working|travell?ing)|(?:doesnt|does not|dont|wont)(?: (?:work|suit)(?: (?:for )?me)?)?|(?:isnt|is not|not) (?:good|great|possible|ideal|an option)|(?:is|are) (?:bad|out|difficult|impossible|no good)|have (?:plans|something)|none(?: of (?:them|these|those))?|not|no)\b`,
    'g',
  ),
  CAN = new RegExp(
    String.raw`\b(?:(?:i )?(?:can|could)(?: (?:do|make|come))?|(?:is|are|would be|will be|sounds?|looks?|be) (?:both |all )?(?:good|great|fine|perfect|best|better|ok|okay|lovely|free|ideal|possible|wonderful|nice)|(?:works?|suits?)(?: (?:best|better|well|fine|great|perfectly))?|(?:im|i am|ill be) (?:free|available|in|around|there|here)|(?:ill|i will|id love to|i would love to) (?:come|be there|take)|(?:id|i would|i) (?:prefer|like|love|say)|lets (?:do|say|take|make it)|yes|yep|yeah|sure|please|good|great|fine|perfect|best|better|lovely|ideal|free|available|ok|okay)\b`,
    'g',
  ),
  /** Says nothing about the day. */
  BESIDE =
    /\b(?:hi|hey|hello|thanks|thank you|so much|oh|ah|well|so|then|also|too|on|at|in the|the|for (?:me|us|dinner|lunch|drinks|that)|with me|i|we|it|that|this|really|very|just|only|dinner|lunch|at yours|at your place|to come|come|see you|there|sorry|unfortunately|definitely|absolutely|personally|evenings?|nights?|day|date)\b/g,
  /** Then it isn't said that they can. */
  MAYBE =
    /\b(?:maybe|perhaps|possibly|probably|might|may be|if|unless|depends?|depending|not sure|unsure|think|guess|hope|hopefully|should|let me|have to (?:check|see|ask)|need to (?:check|see|ask)|will see|ill see|check|ask|later|earlier|until|till|before|week|weekend|month|either)\b/,
  TAKES_BACK = /\b(?:sorry|no|oops|wait|actually|instead)\b/,
  GREETS = /^(?:hi|hey|hello|dear)(?: [\p{L}-]+){0,2}[,!]\s*/iu,
  SENTENCES = /(?<=[.!?…])\s+|\n+/

const small = (said: string) =>
  said
    .replace(GREETS, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[;–—]/g, ',')
    .replace(/[^\p{L}\p{N}:.,? ]/gu, ' ')
    .replace(/[.](?!\d)/g, ' ')
    .replace(SHORT, (one) => LONG[one.slice(0, 3)]!)
    .replace(/\s+/g, ' ')
    .trim()

/** Everything they said to it, taken together. Nothing when one word of it isn't sure. */
export function daysIn(said: readonly Said[], question: Question, here: At): Days | undefined {
  const all: Days[] = []
  for (const { words, at } of said)
    for (const sentence of sentencesIn(words)) {
      const its = small(sentence)
      if (!its || !hasADay(its)) continue
      // "Sunday. Sorry, Friday."
      if (all.length && TAKES_BACK.test(its)) return undefined
      const days =
        MAYBE.test(its.replace(/\ball week(?: long)?\b/g, '')) || its.includes('?')
          ? undefined
          : read(its, at, question, here)
      if (!days) return undefined
      all.push(days)
    }
  return all.length ? together(all) : undefined
}
/** As it stands in the other rules: small, and without what only belongs to writing. */
export const sentencesIn = (words: string) =>
  words
    .replace(GREETS, '')
    .split(SENTENCES)
    .filter((one) => one.trim())
/** "I'll bring a cake!" says nothing about it, and may say whatever it wants. */
export const isAboutDays = (said: string) => hasADay(small(said))
const hasADay = (its: string) =>
  [A_DAY, ANY, NOT, /\bonly\b|\bbut\b|\bexcept\b|\b(?:morning|afternoon|evening|night|noon)s?\b|\d/g].some(
    (one) => its.search(one) >= 0,
  ) || MAYBE.test(its)

function together(all: readonly Days[]): Days | undefined {
  const cans = all.flatMap(({ can }) => (can ? [can] : [])),
    some = cans.filter((one) => one !== 'any').flat(),
    not = [...new Set(all.flatMap((one) => one.not))],
    can = cans.length ? (cans.every((one) => one === 'any') ? 'any' : [...new Set(some)]) : undefined
  // "Sunday works. Sunday doesn't."
  if (Array.isArray(can) && can.some((day) => not.includes(day))) return undefined
  return { ...(can && { can }), not }
}

/** What stands in front of a list of days, or behind it, is about all of it. */
function read(its: string, at: string, question: Question, here: At): Days | undefined {
  const days: string[] = [],
    part = partAsked(question.words)
  let isSure = true
  const marked = its
    .replace(A_DAY, (one) => {
      const day = dayOf(
        one.replace(/s\b/, (s) => (one.endsWith('days') ? '' : s)),
        at,
        question,
        here,
      )
      if (!day) isSure = false
      days.push(day ?? '')
      return `D${days.length - 1}`
    })
    // After six it's still that evening. In the morning it isn't.
    .replace(/\b(?:in the )?(morning|afternoon)s?\b/g, (_, one: string) => (part && part !== one ? ' ? ' : ' '))
    .replace(
      new RegExp(
        `\\b(?:after|from|at)(?: work| ${part === 'evening' || part === 'night' ? AN_EVENING_HOUR : HOUR}(?: on(?:wards?)?)?)\\b`,
        'g',
      ),
      part === 'morning' ? ' ? ' : ' ',
    )
    .replace(
      /,? ?\b(?:but not|but|except(?: for)?|apart from|other than|not)\b(?=(?: on)?(?: the)? D\d)/g,
      (said, index: number, whole: string) => (new RegExp(ANY.source).test(whole.slice(0, index)) ? ' E ' : said),
    )
    .replace(ANY, ' A ')
    .replace(NOT, ' N ')
    .replace(CAN, ' P ')
    .replace(BESIDE, ' ')
    .replace(/\s+/g, ' ')
  if (!isSure || !/^(?:D\d+|[ANPE]|and|or|but|nor|,| )*$/.test(marked)) return undefined
  const [open, without] = marked.split('E')
  if (without !== undefined) {
    // "Any day but Saturday."
    const not = named(without, days)
    return marked.split('E').length > 2 || /[AN]/.test(without) || !/A/.test(open!) || /[DN]/.test(open!)
      ? undefined
      : { can: 'any', not }
  }
  const pieces = marked.split(/\bbut\b/).map((piece) => readPiece(piece, days))
  return pieces.every((one) => one !== undefined) ? together(pieces) : undefined
}
const named = (said: string, days: readonly string[]) =>
  [...said.matchAll(/D(\d+)/g)].map(([, at]) => days[Number(at)]!)
/** "Not Friday, Saturday or Sunday." But "No, Friday." and "Not Sunday, Friday." mean Friday. */
const IS_A_LIST = /^[ ,]*(?:N D\d+(?:(?: ?, ?D\d+)*,? (?:and|or|nor) D\d+)?|D\d+(?: (?:and|or) D\d+)? N)[ ,]*$/
function readPiece(piece: string, days: readonly string[]): Days | undefined {
  const its = named(piece, days),
    isNot = /N/.test(piece)
  if (!its.length)
    return isNot
      ? /[AP]/.test(piece)
        ? undefined
        : { can: [], not: [] }
      : /A/.test(piece)
        ? { can: 'any', not: [] }
        : { not: [] }
  if (/A/.test(piece)) return undefined
  if (!isNot) return { can: its, not: [] }
  // "I can't on Friday, Saturday is fine": each has to have a word of its own.
  if (!/P/.test(piece)) return IS_A_LIST.test(piece) ? { not: its } : undefined
  const parts = piece.split(',').filter((one) => one.trim())
  if (!parts.every((one) => /D/.test(one) && /N/.test(one) !== /P/.test(one))) return undefined
  return together(parts.map((one) => (/N/.test(one) ? { not: named(one, days) } : { can: named(one, days), not: [] })))
}

/** "Sunday" counts from the question, and "tomorrow" from when they wrote it. Two that could be meant are none. */
function dayOf(said: string, at: string, { words, at: asked }: Question, { now, zone }: At): string | undefined {
  const on = (one: string, from: string) => {
      const its = when(one, { for: 'calendar', now: new Date(from), zone })
      return its.is === 'day' ? its.day : undefined
    },
    isNear = /^(?:today|tonight|tomorrow)$/.test(said),
    isNextWeek = /\bnext week\b/i.test(words) && said.endsWith('day'),
    name = isNextWeek ? `on ${said} next week` : isNear ? said : `on ${said}`,
    day = on(name, isNear ? at : asked)
  if (!day || day < dayThere(new Date(now), zone)) return undefined
  return isNear || on(name, at) === day ? day : undefined
}
