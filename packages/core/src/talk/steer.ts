// The small things around a talk, said for you: "again?" becomes a whole sentence, and a word that was put right is told as one.
import { saysOther } from '../signing/same-words.ts'

const tokens = (words: string) => words.split(/\s+/).filter(Boolean)
const bare = (word: string) =>
  word
    .toLowerCase()
    .replaceAll('’', "'")
    .replaceAll(/^[^\p{L}\p{N}$€£₦]+|[^\p{L}\p{N}%]+$/gu, '')
const plain = (words: string) => tokens(words).map(bare).filter(Boolean).join(' ')
const isNot = (word: string) => /^(?:not|no|never|none|nothing|nobody|cannot|without|\w+n't)$/.test(bare(word))

/** Only a word or two, the way they're signed. A whole sentence is said the way it is. */
const AGAIN =
  /^(?:(?:please|sorry|oh|excuse me) )?(?:what|again|once more|one more time|repeat|repeat that|repeat it|say again|say that again|say it again|pardon|what was that|what did you say)(?: please)?$/
/** Only what can't mean anything else. "Go fast" is an answer, and "slow down" is said to a driver. */
const SLOWER =
  /^(?:(?:please|sorry) )?(?:(?:talk|speak|say it|say that|sign) )?(?:slower|slow|slowly|more slowly)(?: please)?$/
export const SAY = {
  hello: 'Hi, I’m Deaf. I sign, and this voice speaks for me. Just talk, and I’ll see your words.',
  /** Who keeps every talk says so. */
  helloKept: 'Hi, I’m Deaf. I sign, and this voice speaks for me. I keep the words. Just talk, and I’ll see them.',
  /** The camera is off, or the signing is used up, so "I sign" wouldn't be true. */
  helloUnseen: 'Hi, I’m Deaf. This voice speaks for me. Just talk, and I’ll see your words.',
  helloUnseenKept: 'Hi, I’m Deaf. This voice speaks for me. I keep the words. Just talk, and I’ll see them.',
  /** At a table. They answer one after the other, so who sits where is known as well. */
  round: 'Hi, I’m Deaf. I sign, and this voice speaks for me. Could each of you say your name, starting on my left?',
  roundUnseen: 'Hi, I’m Deaf. This voice speaks for me. Could each of you say your name, starting on my left?',
  again: 'Sorry, could you say that again?',
  otherwise: 'Sorry, could you say that in another way?',
  /** When it wasn't in the hello, or there was none. */
  kept: 'Just so you know, I keep the words we say.',
  slower: 'Could you talk a little slower, please?',
  closer: 'Sorry, it’s loud here. Could you come a little closer?',
  oneAtATime: 'Sorry, could you talk one at a time, please? I can only follow one of you.',
} as const
export const helloOf = ({ signs, keeps }: { signs: boolean; keeps: boolean }) =>
  signs ? (keeps ? SAY.helloKept : SAY.hello) : keeps ? SAY.helloUnseenKept : SAY.helloUnseen
export const saysItKeeps = (words: string) => words === SAY.helloKept || words === SAY.helloUnseenKept
export function steerOf(words: string): string | undefined {
  const its = plain(words)
  return AGAIN.test(its) ? SAY.again : SLOWER.test(its) ? SAY.slower : undefined
}

/** What the room hears when you want in. */
export const wantsToSay = (name?: string) =>
  name ? `${name} wants to say something.` : 'Excuse me, I’d like to say something.'
const MY_TURN =
  /^(?:(?:please|excuse me|sorry|wait|hey|hold on) )*(?:my turn|i want (?:to )?(?:say|tell|add) something|(?:can|may|could) i (?:say|add) something|i have something to say|let me (?:say something|speak|talk))(?: please)?$/
export const isMyTurn = (words: string) => MY_TURN.test(plain(words))
const MISSED =
  /^(?:(?:please|sorry|wait|ok|okay) )*(?:what did i miss|what have i missed|i missed (?:it|that|something)|what (?:did|are) they (?:say|saying|talk about|talking about)|what are we talking about|catch me up|what happened)(?: just now| so far)?(?: please)?$/
export const isMissed = (words: string) => MISSED.test(plain(words))

/** What's left of it without its "not", so "can't come" and "can come" are the same, and so are "doesn't want" and "wants". */
const withoutNot = (all: string[]) =>
  all
    .map((word) => bare(word))
    .flatMap((word) =>
      word === 'cannot' || word === "can't"
        ? ['can']
        : word === "won't"
          ? ['will']
          : word === 'without'
            ? ['with']
            : /^(?:no|some|every|any)body$/.test(word)
              ? ['body']
              : [word.replace(/n't$/, '')],
    )
    .filter((word) => !/^(?:not|no|never|always|none|some|all|any|an?|the|do|does|did)$/.test(word))
    .map((word) => word.replace(/(?<=\w{2})s$/, ''))
    .join(' ')

/** How much of a sentence may be another one, before it's a new thing they say. */
const MOST_CHANGED = 2,
  LEAST_WORDS = 3,
  ALIKE = 0.6
const unmarked = (all: string[]) => all.join(' ').replace(/[.,!?;:]+$/, '')
/** `isSure`: a "not" came or went, so both can't be true, and it's said by itself. Everything else can be a new wish as well: "I want coffee", and then "I want tea". */
export type Meant = { words: string; isSure: boolean }
/** Signed once more with something else in it: maybe it's what they really meant. Nothing, when it's a new sentence. */
export function meantBy(before: string, now: string): Meant | undefined {
  const [was, is] = [tokens(before), tokens(now)],
    most = Math.max(was.length, is.length)
  if (Math.min(was.length, is.length) < LEAST_WORDS || plain(before) === plain(now)) return undefined
  let front = 0,
    back = 0
  while (front < Math.min(was.length, is.length) && bare(was[front]!) === bare(is[front]!)) front += 1
  while (back < Math.min(was.length, is.length) - front && bare(was.at(-1 - back)!) === bare(is.at(-1 - back)!))
    back += 1
  const gone = was.slice(front, was.length - back),
    come = is.slice(front, is.length - back)
  if ((front + back) / most < ALIKE || gone.length > MOST_CHANGED || come.length > MOST_CHANGED) return undefined
  // A "not" that came or went turns all of it round, so all of it is said. With anything else in it that's new, it can be a new wish: "no milk", and then "two sugars".
  if ([...gone, ...come].some(isNot))
    return { words: `Sorry, I meant: ${now}`, isSure: withoutNot(gone) === withoutNot(come) }
  // A word more or less is the same thing, said a little fuller.
  if (!come.length || !gone.length) return undefined
  // "Three" by itself says too little: "three coffees".
  const isNumber = /^(?:\d[\d.,:]*|one|two|three|four|five|six|seven|eight|nine|ten)$/.test(bare(come.at(-1)!)),
    next = isNumber && back ? is[is.length - back]! : undefined
  return {
    words: `Sorry, I meant ${unmarked([...come, ...(next ? [next] : [])])}, not ${unmarked(gone)}.`,
    isSure: false,
  }
}

/** The beginning of something the voice said, too short to be sure. */
export const mayBeOurs = (heard: string, ours: string) => {
  const its = plain(heard)
  return its !== '' && its.split(' ').length < LEAST_WORDS && ` ${plain(ours)} `.includes(` ${its} `)
}
/** What the voice said, heard by our own microphone. It's taken out, and what they said over it stays. So does something that sounds like it and says something else: "Can't you come?" is an answer to "Can you come?". */
export function withoutOurs(heard: string, ours: string, isEnglish = true): string {
  const its = tokens(heard),
    all = tokens(ours).filter(bare),
    said = all.map(bare)
  if (!said.length) return heard
  // The longest stretch of it that's ours, in its order, with a misheard word or two in it.
  let best = { from: 0, to: 0, count: 0, first: 0, last: 0 }
  for (let start = 0; start < its.length; start += 1) {
    const first = said.indexOf(bare(its[start]!))
    let at = first,
      count = 0,
      end = start,
      missed = 0
    if (at < 0) continue
    for (let i = start; i < its.length && missed < 3; i += 1) {
      const next = said.indexOf(bare(its[i]!), at)
      if (next >= 0 && next - at < 4) {
        at = next + 1
        count += 1
        end = i + 1
        missed = 0
      } else missed += 1
    }
    if (count > best.count) best = { from: start, to: end, count, first, last: at }
  }
  // The word right before it and right behind it can be the one that's different, so they're looked at as well.
  const before = Math.min(best.first, best.from, 1),
    behind = Math.min(said.length - best.last, its.length - best.to, 1)
  const isOurs =
    best.count >= Math.min(3, said.length) &&
    best.count / (best.to - best.from) >= 0.6 &&
    !saysOther(
      all.slice(best.first - before, best.last + behind).join(' '),
      its.slice(best.from - before, best.to + behind).join(' '),
      isEnglish,
    )
  return isOurs ? [...its.slice(0, best.from), ...its.slice(best.to)].join(' ') : heard
}
/** What was said of it before it was stopped, to the end of that word. Nothing, when it never got that far. */
export function saidUpTo(words: string, upTo: number) {
  const to = upTo <= 0 ? 0 : upTo + (/^[^\s]*/.exec(words.slice(upTo))?.[0].length ?? 0)
  return words.slice(0, to).trimEnd()
}
