// What you say often when you're out: "Could you write it down?" One press says it, and shows it big.
import type { Line } from '../talk/kinds.ts'
import { SAY } from '../talk/steer.ts'
import { newThing, type Body, type Change } from './thing.ts'

/** There from the start. Changed or thrown out, it's kept what became of it. */
export const STARTERS = {
  face: 'Please face me.',
  write: 'Could you write it down?',
  moment: SAY.moment,
} as const
export type Starter = keyof typeof STARTERS
export const starterIds = Object.keys(STARTERS) as Starter[]

type PhraseThing = { id: string; words: string; body: Body<'phrase'>; madeAt: string }
/** `was`: what's kept about it already. */
export type Phrase<T extends PhraseThing = PhraseThing> = {
  id: string
  words: string
  starter?: Starter | undefined
  was?: T | undefined
}
/** The ones from the start first, and then the way they came, so each one always stands where it stood. */
export function phrasesOf<T extends PhraseThing>(kept: readonly T[]): Phrase<T>[] {
  const all = kept.toSorted((a, b) => (a.madeAt < b.madeAt ? -1 : 1)),
    more: T[] = []
  const first = starterIds.flatMap((starter): Phrase<T>[] => {
    // Two devices without internet can each make something else of it. Then what somebody wrote counts, and nothing they wrote is hidden.
    const its = all.filter(({ body }) => body.starter === starter),
      [was, ...others] = its.filter(({ words }) => words)
    for (const one of others) if (![was!, ...more].some(({ words }) => isSamePhrase(words, one.words))) more.push(one)
    return its.length && !was ? [] : [{ id: was?.id ?? starter, words: was?.words ?? STARTERS[starter], starter, was }]
  })
  return [
    ...first,
    ...[...more, ...all.filter(({ body, words }) => !body.starter && words)].map((was): Phrase<T> => ({
      id: was.id,
      words: was.words,
      was,
    })),
  ]
}
/** These are for somebody who sits in front of you. In a meeting nobody can turn to you. */
const ONLY_NEAR: readonly string[] = [STARTERS.face, STARTERS.write],
  YES = 'Yes, that’s fine.'
/** What stands under "Type", ready to be pressed: the first few that fit where they are. */
export function readyFor(all: readonly Pick<Phrase, 'words'>[], isNear: boolean, most: number): string[] {
  const words = all.map((one) => one.words)
  return (isNear ? words : [YES, ...words.filter((one) => one !== YES && !ONLY_NEAR.includes(one))]).slice(0, most)
}
/** Only how it's written may be different. "$1.50" isn't "$150", and a question isn't an answer. */
const asSaid = (words: string) =>
  words
    .normalize('NFKC')
    .replaceAll('’', "'")
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replace(/[.!]+$/, '')
    .toLowerCase()
export const isSamePhrase = (a: string, b: string) => asSaid(a) === asSaid(b)
export const newPhrase = (words: string, starter?: Starter): Change =>
  newThing('phrase', words.trim(), starter ? { starter } : {})

/* ---------- asked for in signs ---------- */

const POLITE = '(?:(?:please|now|ok(?:ay)?|kakite|can you|could you|would you)[,\\s]+)*',
  AT_THE_END = '(?:[,\\s]*(?:please|thanks|thank you|kakite))*[.!?]*',
  KEEP = '(?:keep|save|remember|add)',
  IT = '(?:this|that|it|these words|this one|that one)'
const OUT = "for when i(?:[’']?m| am) (?:out(?: and about)?|outside|away|on the go)",
  AS_ONE = '(?:to|with|in|under) my phrases|as (?:a|one of my) phrases?',
  FOR = `(?:${OUT}|${AS_ONE})`
const AHEAD = new RegExp(`^${POLITE}${KEEP}\\s+${IT}\\s+${FOR}(?:${AT_THE_END}|\\s*[:,.!?–—-]+\\s*(.*))$`, 'is'),
  BEHIND = new RegExp(`^(.+?[.!?,;])\\s*${POLITE}${KEEP}\\s+${IT}\\s+${FOR}${AT_THE_END}$`, 'is')
/** "Keep the milk for when I'm out" is no phrase. Only between quotes, or called one. */
const WITHIN = new RegExp(
  `^${POLITE}${KEEP}\\s+(?:[“"](.+?)[”"]\\s+${FOR}|(?!${IT}\\s)(.+?)\\s+(?:${AS_ONE}))${AT_THE_END}$`,
  'is',
)
const bare = (words: string) =>
  words
    .trim()
    .replace(/^[“"‘']+|[”"’']+$/g, '')
    .replace(/[,;:]$/, '')
    .trim()
/** "Keep this for when I'm out: one flat white, please." An empty one means what's in front of them, or what they wrote last. */
export function saidPhrase(words: string): string | undefined {
  const its = words.trim(),
    ahead = AHEAD.exec(its)
  if (ahead) return bare(ahead[1] ?? '')
  const found = BEHIND.exec(its)?.[1] ?? WITHIN.exec(its)?.slice(1).find(Boolean)
  const is = found && bare(found)
  return is ? is.charAt(0).toLocaleUpperCase() + is.slice(1) : undefined
}

/** "Sign in", "sign my contract" and "a sign of respect" are something else. After a colon or between quotes it's always words. */
const NOT_A_SIGN =
  '(?!\\s*(?:in|up|on|off|out|over|into|for|of|the|this|that|these|those|my|his|her|its|their|our|your|a|an)\\b(?!\\s+(?:words?|sentence|(?:(?:first|last|full|sign)\\s+)?name)\\b))'
/** "Show them how to sign thank you", and "the sign for the bathroom". */
const SHOWS = new RegExp(
  `^${POLITE}(?:show|teach)\\s+(?!(?:it|this|that|the|a|an|all|everything)\\b)([\\p{L}’'-]+(?:\\s+(?!how\\b|to\\b|the\\b|a\\b|some\\b)[\\p{L}’'-]+){0,2})\\s+(?:(?:the|a|some)\\s+signs?\\s+for\\b(?:\\s+(?:the|a|an)\\b)?|(?:how\\s+(?:to|you|do\\s+you|i|they|we)\\s+(?:can\\s+)?signs?|to\\s+sign|(?:the|a|some)\\s+signs?)\\b${NOT_A_SIGN})[:,]?\\s*(.*)$`,
  'isu',
)
/** For whom, and what. Without words they pick them. */
export function asksToShow(words: string): { who: 'me' | 'them'; words: string } | undefined {
  const [, who, what = ''] = SHOWS.exec(words.trim()) ?? []
  if (!who) return undefined
  const without = what
      .replace(/^(?:the )?words? (?=.)/i, '')
      .replace(/\s+please[.!?]*$/i, '')
      .replace(/[.]+$/, ''),
    its = bare(
      /^(?:how|who|what|when|where|why|which|do|does|did|are|is|can|could|will|would|have)\b/i.test(without)
        ? without
        : without.replace(/\?+$/, ''),
    )
  // "Show them how to sign it": what "it" is, only they know.
  const said = /^(?:it|this|that|something)$/i.test(its) ? '' : its.charAt(0).toLocaleUpperCase() + its.slice(1)
  if (/^me$/i.test(who) && !said) return undefined
  return { who: /^me$/i.test(who) ? 'me' : 'them', words: said }
}
/** "My name" is signed as the name. */
export const withName = (words: string, name: string | undefined) => (name && /^my name$/i.test(words) ? name : words)

/** What you said last, for "keep this as a phrase". */
export const lastSaid = (lines: readonly Line[]) => lines.findLast((one) => one.by === 'you' && !one.loud)?.words
