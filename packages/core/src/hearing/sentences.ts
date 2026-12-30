// From drafts to sentences. Somebody who doesn't stop talking is cut where a thought ends, and English that came without marks gets them:
// a question that's signed like a statement isn't a question.
import { baseOf, ENGLISH } from '../languages.ts'
import type { Hearing } from './ear.ts'
import { A_WORD_MS, DRAFTS_KEPT, LONG } from './numbers.ts'
import { settle, type Unsure } from './sure.ts'

export type Sentence = { id: string; words: string; unsure: Unsure[]; /** When each word was first written down. */ at?: number[] }
type Options = { language: string; /** What they're saying right now, without what was handed over already. */ draft: (id: string, words: string) => void; sentence: (it: Sentence) => void }
type Going = { drafts: { words: string[]; at: number }[]; /** How many words of it were handed over, and how often. */ taken: number; times: number; /** The last of them, to find the place again. */ last: string[]; /** When there were this many words for the first time. */ seen: number[] }

const tokens = (words: string) => words.split(/\s+/).filter(Boolean)
const bare = (word: string) => word.toLowerCase().replaceAll(/[^\p{L}\p{N}']/gu, '')
const BEGINS_NEW = new Set('and but so because then or if when while although though unless until where which'.split(' '))
const isNotWord = (word: string) => /^(?:not|no|never|cannot|don't|\w+n't)$/.test(bare(word))
const same = (a: string[], b: string[]) => { let count = 0; while (count < a.length && count < b.length && bare(a[count]!) === bare(b[count]!)) count += 1; return count }

export function sentencesFrom({ language, draft, sentence }: Options) {
  const all = new Map<string, Going>(), isEnglish = baseOf(language) === ENGLISH
  const give = (id: string, going: Going, words: string[], drafts: string[], from: number, now: number, told: Unsure[] = []) => {
    const { words: its, unsure: wavered } = settle(words.join(' '), drafts), unsure = [...wavered, ...told.filter(({ word }) => its.toLowerCase().includes(word.toLowerCase()) && !wavered.some((one) => one.word === word))]
    going.times += 1
    if (/[\p{L}\p{N}]/u.test(its)) sentence({ id: `${id}/${going.times}`, words: isEnglish ? withMarks(its) : its, unsure, at: whenSaid(words.map((_, i) => going.seen[from + i] ?? now)) })
  }
  /** Where the rest begins. The end can have a word more or less than the drafts did. */
  const restOf = (words: string[], { taken, last }: Going) => {
    if (!taken) return 0
    for (const off of [0, 1, -1, 2, -2, 3, -3]) { const at = taken + off; if (at > 0 && last.every((word, i) => bare(words[at - last.length + i] ?? '') === bare(word))) return at }
    return Math.min(taken, words.length)
  }
  return ({ id, words, isFinal, unsure, isUnclear }: Hearing, at = performance.now()) => {
    const its = tokens(words), going = all.get(id) ?? { drafts: [], taken: 0, times: 0, last: [], seen: [] }, from = restOf(its, going)
    all.set(id, going)
    const draftsNow = () => going.drafts.map((one) => one.words.slice(restOf(one.words, going)).join(' '))
    if (isFinal) { all.delete(id); give(id, going, its.slice(from), draftsNow(), from, at, isUnclear ? its.slice(from).map((word) => ({ word: word.replace(/[.,!?;:]+$/, '') })) : unsure); return }
    while (going.seen.length < its.length) going.seen.push(at)
    going.drafts.push({ words: its, at })
    if (going.drafts.length > DRAFTS_KEPT) going.drafts.shift()
    // What every draft of the last moment says, and one from before it.
    const old = going.drafts.findLastIndex((one) => at - one.at >= LONG.settledMs), settled = old < 0 ? 0 : Math.min(...going.drafts.slice(old).map((one) => same(one.words, its)))
    const cut = cutAt(its, from, Math.min(settled, its.length - LONG.keeps))
    if (cut) {
      const drafts = going.drafts.map((one) => one.words.slice(from, cut).join(' '))
      give(id, going, its.slice(from, cut), drafts, from, at)
      going.taken = cut
      going.last = its.slice(Math.max(0, cut - 2), cut)
      draft(`${id}/${going.times + 1}`, its.slice(cut).join(' '))
    } else draft(`${id}/${going.times + 1}`, its.slice(from).join(' '))
  }
}

/** Several words often come at once. Nobody says two at the same moment, so the ones before the last were said earlier. */
function whenSaid(seen: number[]) {
  const at = [...seen]
  for (let i = at.length - 2; i >= 0; i -= 1) at[i] = Math.min(at[i]!, at[i + 1]! - A_WORD_MS)
  return at
}

/** Where it can be cut, or nothing. `to`: up to here it doesn't change any more. */
function cutAt(words: string[], from: number, to: number) {
  if (to - from < LONG.words) return undefined
  // Whoever hears it wrote a full stop there.
  for (let at = to; at > from + 2; at -= 1) if (/[.?!…。？！]["”’)]*$/.test(words[at - 1]!)) return at
  for (let at = to; at > from + LONG.words / 2; at -= 1) if (BEGINS_NEW.has(bare(words[at]!)) && !isNotWord(words[at - 1]!)) return at
  if (to - from < LONG.most) return undefined
  // Never between "don't" and what it's about.
  for (let at = to; at > from + LONG.words / 2; at -= 1) if (!isNotWord(words[at - 1]!)) return at
  return undefined
}

/* ---------- marks ---------- */

const WH = 'what|where|when|who|whose|which|how|why', AUX = "do|does|did|are|is|am|was|were|can|could|will|would|have|has|should|shall|may|don't|didn't|aren't|isn't|can't|couldn't|won't|wouldn't|haven't|shouldn't"
/** "…do you want it to go": hardly anything but a question begins like that. */
const YOU_TOO = new RegExp(`(?<=\\S+ \\S+ )(?<!\\b(?:and|or|but|if|that|so|as|nor|neither|than|${WH})(?: \\w+)? )((?:(?:${WH})(?: (?:kind|sort|size|time|one|much|many|long|far|often|about))? )?(?:do|did|are|can|could|will|would|have|should) (?:you|we)\\b)`, 'gi')
const ASKS = new RegExp(`^(?:(?:hi|hello|hey|ok|okay|so|and|well|sorry|now|right|alright|excuse me|but|then|yes|yeah|no|sir|ma'am|madam|please) )*(?:(?:${WH})(?:'s|'re)?|(?:${AUX}) (?:i|you|he|she|it|we|they|this|that|these|those|there|the|your|my|our|anyone|anybody|somebody|someone))\\b`, 'i')
/** "What a day", "when you're done, sit down": those begin like one, and aren't. */
const ASKS_NOT = /^(?:what an? |how (?:nice|lovely|sweet|kind)\b|when(?:ever)? (?:you|it|he|she|they|we|i|your|the)(?:'re|'s)? (?!going\b))/i
const BEGINS_WH = new RegExp(`^(?:(?:hi|hello|hey|ok|okay|so|and|well|sorry) )*(?:${WH})\\b(?!'s|'re)`, 'i')
/** "Tola, can you tell Maya": a name first, and then it's asked. */
const ASKS_ONE = /^(?!(?:if|when|that|so|as|only|whatever|because|and|but) )[\p{L}'-]+ (?:can|could|would|will|do|did|are|have) you\b/iu
/** Behind a question something else begins: "What's your name I'll call you". Not behind "do you think" and "tell me what". */
const THEN = /(?<=\S+ \S+ )(?<!\b(?:think|know|say|said|mean|hope|believe|guess|sure|wish|feel|see|remember|tell|told|like|because|and|or|but|if|that|than|as|so|when|what|where|who|how|why|which|while|until|before|after|now|once) )(?=(?:i'll|i'm|i've|we'll|we're|let me|thank you|thanks|that's|it's)\b)/i
const large = (words: string) => words.replace(/^\P{L}*\p{L}/u, (first) => first.toUpperCase()).replaceAll(/\bi(?=\b(?!\.))/g, 'I')

const asks = (one: string) => (ASKS.test(one) && !ASKS_NOT.test(one)) || ASKS_ONE.test(one)

/** Only for words that came with no marks at all. */
export function withMarks(words: string) {
  if (/[.?!…]/.test(words.replaceAll(/\d[.:]\d/g, ''))) return large(words)
  // "What kind of milk do you want" is one question.
  const pieces = words.replaceAll(YOU_TOO, '\n$1').split('\n').reduce<string[]>((all, one) => { const last = all.at(-1); if (last !== undefined && BEGINS_WH.test(last)) all[all.length - 1] = last + one; else all.push(one); return all }, [])
  return pieces.flatMap((one) => (asks(one.trim()) ? one.split(THEN) : [one])).map((one) => one.trim()).filter(Boolean).map((one) => `${large(one)}${asks(one) ? '?' : '.'}`).join(' ')
}
