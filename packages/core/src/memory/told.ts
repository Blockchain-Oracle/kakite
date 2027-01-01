// What a sentence says by itself about what's remembered, so nobody has to think about it. And how they like things, counted until it's a habit.
import { bareName, MOST_FACT, MOST_NAME } from '../kept/thing.ts'
import { isSecret, SAYS_REMEMBER } from './never.ts'
import { A_DAY_MS, capital, untilIn } from './until.ts'
import { calledAs, KIN } from './who.ts'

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
