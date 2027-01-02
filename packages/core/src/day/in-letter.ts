// "My brother cooks on Saturday at seven. Are you coming?": the time somebody writes about, so their own day can stand under it.
// Nobody asked for it, so it has to be certain. A deadline, something that's over, two times to choose from or another time zone: then there's none.
import type { At } from '../deeds/deed.ts'
import { when } from '../sentence/when/read.ts'
import { dayThere, partsNow } from '../zones.ts'
import { spanOf, wholeDay, type Asked } from './asked.ts'

export type Written = {
  words: string
  /** Its subject. */ about?: string | undefined
  /** When it was written. Their "tomorrow" counts from there. */ at: string
  /** Something was said before it. "Does one o'clock work?" is then about a day nobody sees here. */ isLater?: boolean
}

const SENTENCES = /(?<=[.!?])\s+|\n+/,
  ASKS = /\?["”’)]*$/,
  DAY =
    '(?:(?:sun|mon|tues|wednes|thurs|fri|satur)day|today|tonight|tomorrow|weekend|(?:jan|febr)uary|march|april|may(?= \\d)|(?<=\\d )may|june|july|august|(?:sept|nov|dec)ember|october)',
  /** "By Friday", "until five": that's when something has to be finished. */
  A_DEADLINE = new RegExp(
    `\\b(?:by|before|until|till|since)\\s+(?:the |next |this |end of |around |about )*(?:${DAY}|\\d|noon|midnight)`,
    'i',
  ),
  /** "The pictures from Friday" are about Friday, and nobody meets then. */
  NOT_ON_IT = new RegExp(`\\b(?:from|of|after)\\s+(?:last |this )?${DAY}`, 'i'),
  IS_OVER =
    /\b(?:was|were|wasn[’']t|weren[’']t|went|came|met|saw|did|didn[’']t|been|sent|wrote|had(?! to)|yesterday|ago|last)\b/i,
  /** Theirs isn't ours, and nobody wants to work that out wrong. */
  A_ZONE =
    /\b(?:[ECMP][SD]T|GMT|UTC|CES?T|WES?T|EES?T|BST|IST|JST|KST|SGT|AE[SD]T|WAT|CAT|EAT|SAST)\b|\d\s*(?:[AaPp]\.?[Mm]\.?)?\s*(?:ET|CT|MT|PT)\b|\b(?:my|our|their|eastern|central|pacific|mountain|local) time\b|(?<=\S )[A-Z][a-z]+ time\b/,
  /** At seven somebody cooks in the evening. The train and the school may be in the morning. */
  MAYBE_EARLY =
    /\b(?:morning|breakfast|school|class|gym|run|train|bus|flight|plane|airport|work|office|call|meeting|stand-?up|doctor|dentist|appointment|clinic|hospital)\b/i,
  /** "Kongens gate 14, second floor": that's where, and not when. */
  A_PLACE =
    /\b(?:street|str|st|road|rd|avenue|ave|lane|gate|square|platform|gleis|room|floor|flat|apartment|apt|house|building|door|hall|studio|suite|level|terminal|seat|row|table|bus|tram|line|page|chapter|no\.?|number)\s+#?\d+\p{L}?\b|\b(?:\d+(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|top|ground)\s+(?:floor|row|door|street|avenue)\b/giu,
  /** "85 euros a month", "14 of us", "9 kg": that's how much, and not when. */
  AN_AMOUNT =
    /(?:[$€£¥₦]\s?\d+(?:[.,]\d+)*|\b\d+(?:[.,]\d+)*\s?(?:%|(?:euros?|eur|dollars?|usd|pounds?|gbp|naira|ngn|cents?|percent|kilos?|kg|grams?|g|lbs?|km|miles?|cm|mm|(?:kilo|centi)?met(?:er|re)s?|lit(?:er|re)s?|degrees?|people|persons?|guests?|kids|children|of (?:us|you|them))\b))(?:\s+(?:an?|per|each|every)\s+(?:hour|day|night|week|month|year|person|head)\b)?/giu,
  /** "At six instead of seven", "85 instead of 70": that's what it was. */
  WHAT_IT_WAS = /\b(?:instead of|rather than|up from|down from)\s+\d+(?:[.:,]\d+)*(?:\s?[ap]\.?m\b\.?)?/giu,
  A_MEAL = /\b(breakfast|lunch|dinner)\b/i,
  /** With only a day it's about being somewhere, and not about "three pictures on Friday". */
  MEETS =
    /\b(?:free|time|around|there|here|busy|plans?|join|(?:com|meet|see|visit|walk|talk|call|work)(?:e|ing)?|breakfast|lunch|dinner|coffee|tea|drinks?|party)\b/i,
  AN_ANSWER = /^(?:re|fwd?|aw|wg)\s*:/i
export const HAS_A_DAY = new RegExp(`\\b${DAY}\\b|\\b\\d{1,2}(?:st|nd|rd|th)\\b|\\b\\d{1,2}[./]\\d{1,2}\\b`, 'i')

/** What one piece of it says. `two`: there's more than one time in it. */
function read(said: string, written: Date, { now, zone }: At): Asked | 'two' | undefined {
  const its = when(said, { for: 'calendar', now: written, zone })
  if (its.is === 'day') {
    const meal = A_MEAL.exec(said)?.[1]?.toLowerCase() as Asked['meal']
    // "See you on Friday!" asks for nothing, and with no hour there's nothing to look up either.
    if (!ASKS.test(said.trim()) || NOT_ON_IT.test(said) || !MEETS.test(said)) return undefined
    return stillComes({ day: its.day, ...(its.part && { part: its.part }), ...(meal && !its.part && { meal }) })
  }
  if (its.is === 'unsure' && its.why === 'more-than-one') return 'two'
  const all =
      its.is === 'at'
        ? [its.at]
        : its.is === 'unsure' && its.why === 'which-time' && !MAYBE_EARLY.test(said)
          ? its.could.flatMap((one) => ('at' in one ? [one.at] : []))
          : [],
    at = all.toSorted((a, b) => partsNow(a, zone) - partsNow(b, zone)).at(-1)
  return at && stillComes({ day: dayThere(at, zone), at: at.toISOString() })

  function stillComes(asked: Asked) {
    const { until } = asked.at || asked.part || asked.meal ? spanOf(asked, zone) : wholeDay(asked.day, zone)
    return until > now ? asked : undefined
  }
}

export function timeIn({ words, about, at, isLater }: Written, here: At): Asked | undefined {
  if (A_ZONE.test(words)) return undefined
  const written = new Date(at),
    all = words
      .split(SENTENCES)
      .map((one) => one.replace(A_PLACE, 'there').replace(AN_AMOUNT, 'some').replace(WHAT_IT_WAS, '').trim())
      .filter((one) => one && !A_DEADLINE.test(one) && !IS_OVER.test(one)),
    // "Lunch on Friday" stands at the top, and under it only "Does one o'clock work?" But not the subject of an old letter.
    top =
      about && !AN_ANSWER.test(about) && HAS_A_DAY.test(about) && !all.some((one) => HAS_A_DAY.test(one)) ? about : '',
    sentences = top ? [/[.!?]$/.test(top) ? top : `${top}.`, ...all] : all,
    isOnlyAnHour = (isLater || (about && AN_ANSWER.test(about))) && !sentences.some((one) => HAS_A_DAY.test(one)),
    look = (said: readonly string[]) => read(said.join(' '), written, here),
    whole = look(sentences.length && ASKS.test(sentences.at(-1)!) ? sentences : withAsksLast(sentences))
  if (isOnlyAnHour) return undefined
  if (whole !== 'two') return whole
  // There's more than one time in it. Then it's the one they ask about, if it's only one.
  const asked = sentences.flatMap((one, i) => {
    if (!ASKS.test(one)) return []
    const before = sentences[i - 1],
      its = HAS_A_DAY.test(one) || !before ? look([one]) : look([before, one])
    return its ? [its] : []
  })
  const [one] = asked
  return one && one !== 'two' && asked.every((other) => isSame(other, one)) ? one : undefined
}
/** "Coffee tomorrow? I'd love to see you." asks as well, and only the order is another one. */
const withAsksLast = (sentences: readonly string[]) => [
  ...sentences.filter((one) => !ASKS.test(one)),
  ...sentences.filter((one) => ASKS.test(one)),
]
const isSame = (one: Asked | 'two', other: Asked) =>
  one !== 'two' && one.day === other.day && one.at === other.at && one.part === other.part

const ONE_OR_ANOTHER = /,|\b(?:or|and)\b/i,
  /** “Which evening?” names none. */ ASKS_WHEN = /\b(?:which|what|any|some|every)\b/i
/** Whatever it asks about is over by now: “Can we have lunch tomorrow?”, two days later. When it has to be finished is something else, that's still wanted then. */
export function isPast({ words, about = '', at }: Written, { now, zone }: At) {
  const written = new Date(at),
    ends = [AN_ANSWER.test(about) ? '' : about, ...words.split(SENTENCES)]
      .filter((one) => one && ![A_DEADLINE, IS_OVER, NOT_ON_IT, ASKS_WHEN].some((is) => is.test(one)))
      .flatMap((one) => one.split(ONE_OR_ANOTHER))
      .flatMap((one) => {
        const its = when(one, { for: 'calendar', now: written, zone }),
          all = its.is === 'at' || its.is === 'day' ? [its] : its.is === 'unsure' ? its.could : []
        return all.map((it) => ('day' in it ? spanOf(it, zone).until : it.at.getTime()))
      })
  return ends.length > 0 && Math.max(...ends) <= now
}
/** "Send the design on Friday", agreed in a meeting. That's theirs to do on that day, so here a day alone is enough, and so is "by Friday". */
export function dayOfPromise(words: string, at: string, here: At): Asked | undefined {
  const its = timeIn({ words, at }, here)
  if (its || NOT_ON_IT.test(words) || IS_OVER.test(words)) return its
  const named = when(words, { for: 'calendar', now: new Date(at), zone: here.zone })
  if (named.is !== 'day' || wholeDay(named.day, here.zone).until <= here.now) return undefined
  return { day: named.day, ...(named.part && { part: named.part }) }
}
