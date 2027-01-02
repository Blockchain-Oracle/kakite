// "I can't on Saturday. I have to work." says all of it, and read by somebody hearing it sounds cold. Then "Warmer" and "Shorter" stand beside Send.
// That it sounds cold is known by a rule. Only the other words come from somebody who writes, and the same rule book says afterwards if they still say the same.
import { z } from 'zod'
import { bareName } from '../kept/thing.ts'
import { givesSecret } from '../memory/never.ts'
import { numbersMadeUp } from '../signing/same-numbers.ts'
import { factsChanged, hasNot, namesChanged, turnedAround, turnedInShort } from '../signing/same-words.ts'
import { looksEnglish } from '../signing/shorter.ts'

export const WAYS = ['warmer', 'shorter'] as const
export type Way = (typeof WAYS)[number]
/** What's pressed, and what it's called on the card. */
export const WAY_SAYS = { yours: 'Yours', warmer: 'Warmer', shorter: 'Shorter' } as const
/** One of the ways their words were said, theirs first. */
export type Said = {
  way: Way | 'yours'
  words: string
  /** What it says, when it's in another language. */ english?: string
}

/** An answer. A whole letter has room for its own manners, and nobody weighs that by a rule. */
const MOST_TO_SOUND_COLD = 280
const SAYS_NO =
    /\b(?:no|not|never|nobody|nothing|cannot|unable|impossible|busy)\b|n[’']t\b|\bI (?:have|need) to\b|\btoo (?:late|early|far|expensive)\b/i,
  DEMANDS = /\byou (?:have to|must|need to|should)\b|\bI (?:want|need)\b/i,
  IS_WARM =
    /\b(?:thanks?|thank you|sorry|please|glad(?:ly)?|happy|love|lovely|hope|nice|kind|great|wonderful|dear|hi|hello|hey|miss|welcome|appreciate|cheers|hugs?|enjoy|have (?:fun|a good|a nice)|congratulations|good luck|no (?:problem|worries)|don[’']t worry|can[’']t wait|looking forward|wish I could|unfortunately|see you)\b|[!❤♥]|\p{Extended_Pictographic}/iu
export const soundsCold = (words: string) =>
  words.length <= MOST_TO_SOUND_COLD &&
  (SAYS_NO.test(words) || DEMANDS.test(words)) &&
  !IS_WARM.test(words) &&
  looksEnglish(words)

const sentencesIn = (words: string) =>
  [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(words)].filter(({ segment }) => segment.trim())
    .length
/** One sentence of up to so many letters is short already. */
const SHORT = 90
export const canBeShorter = (words: string) => sentencesIn(words) > 1 || words.length > SHORT

/** About a page. Anything longer goes to whoever writes letters. */
export const MOST_TO_SAY = 1_500
/** Nobody reads a password, not even to make it sound nicer (rule 28). */
export const mayBeSaid = (words: string) => words.length <= MOST_TO_SAY && !givesSecret(words)
/** Which of them stand on the card. Each once: what was made warmer isn't made warmer still. */
export function waysFor(words: string, ways: readonly Said[] = []): Way[] {
  const at = ways.findIndex((one) => one.words === words),
    so = at < 0 ? [] : ways.slice(0, at + 1),
    yours = so[0]?.words ?? words
  if (!soundsCold(yours)) return []
  const isNew = (way: Way) => !so.some((one) => one.way === way)
  return WAYS.filter((way) => isNew(way) && (way === 'warmer' || canBeShorter(words)))
}
/** What the arrow brings back: the one before this. */
export function wayBefore(words: string, ways: readonly Said[] = []): Said | undefined {
  const at = ways.findIndex((one) => one.words === words)
  return at > 0 ? ways[at - 1] : undefined
}

/* ---------- signed ---------- */

const BEGINS = '^(?:(?:please|no|ok|okay|and|now|but|so) )*',
  MAKE = '(?:(?:can|could) you )?(?:(?:make|say|write|put) (?:it|this|that) )?(?:(?:a )?(?:bit|little) |even |much )?',
  ENDS = '(?: please)?$'
const ASKED: Record<Way, RegExp> = {
  warmer: new RegExp(
    `${BEGINS}(?:${MAKE}(?:warmer|kinder|nicer|friendlier|gentler|softer|more (?:polite|friendly|kind))|(?:(?:it|this|that) )?(?:sounds |its |is )?too (?:cold|hard|rude|harsh|direct))${ENDS}`,
  ),
  shorter: new RegExp(
    `${BEGINS}(?:${MAKE}shorter|make (?:it|this|that) short|(?:(?:it|this|that) )?(?:its |is )?too long)${ENDS}`,
  ),
}
const MY_OWN =
  /^(?:(?:no|please|back to|go back to|use|take) )*(?:my own words|my words|yours|mine|undo|undo (?:it|that|this))(?: please)?$/
/** With a card in front of them that waits. `back`: the arrow. */
export function wayAsked(said: string): Way | 'back' | undefined {
  const bare = bareName(said)
  return MY_OWN.test(bare) ? 'back' : WAYS.find((way) => ASKED[way].test(bare))
}

/* ---------- does it still say the same? ---------- */

/** A warm "no" easily becomes a "maybe", or promises another day. Each of these has to be theirs already. */
const OFFERS =
  /\b(?:maybe|perhaps|might|try to|next time|another (?:time|day)|some other time|rain check|let[’']s|let me|I[’']ll|I will|I promise|I[’']d (?:love|like) to|I would (?:love|like) to|wish I could|hope to|looking forward|can[’']t wait|see you|soon)\b/gi
/** A word or two of thanks, and no speech. */
const MOST_MORE = 90
/** What's in `now` and wasn't theirs, in words for whoever wrote it. Nothing: it still says the same. `asked` is what it answers. */
export function wrongIn({
  was,
  now,
  way,
  asked = '',
  isEnglish = true,
}: {
  was: string
  now: string
  way: Way
  asked?: string | undefined
  isEnglish?: boolean
}): string[] {
  const wrong: string[] = []
  if (way === 'shorter' && now.length >= was.length) wrong.push('it isn’t shorter')
  if (way === 'warmer' && now.length > was.length + MOST_MORE) wrong.push('it says much more than they did')
  if (!isEnglish) {
    if (numbersMadeUp(was, now).length) wrong.push('a number that isn’t theirs')
    if (hasNot(was, false) && !hasNot(now, false)) wrong.push('the "not" is gone')
    return wrong
  }
  const facts = factsChanged(was, now, asked),
    names = namesChanged(was, now),
    had = new Set((was.match(OFFERS) ?? []).map((one) => one.toLowerCase()))
  const lost = way === 'warmer' ? [...facts.lost, ...names.lost] : facts.lost.filter((fact) => fact === 'not')
  const added = [...facts.added, ...names.added.filter((one) => !asked.includes(one))]
  const offers = (now.match(OFFERS) ?? []).filter((one) => !had.has(one.toLowerCase()))
  if (lost.length) wrong.push(`this is gone: ${lost.join(', ')}`)
  if (added.length) wrong.push(`this isn’t theirs: ${added.join(', ')}`)
  if (offers.length) wrong.push(`they didn’t offer or promise this: ${offers.join(', ')}`)
  const turned = way === 'warmer' ? turnedAround(was, now) : turnedInShort(was, now)
  if (turned) wrong.push(`this says the opposite: ${turned}`)
  return wrong
}

/* ---------- asked of our server ---------- */

export const ToTone = z.strictObject({ id: z.uuid(), print: z.string().min(1).max(100), way: z.enum(WAYS) })
export type ToTone = z.infer<typeof ToTone>
/** Two sentences come after a second or two. */
export const TONE_WITHIN_MS = 30_000
