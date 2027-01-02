// "Dinner at mine? Can you come?" went out to one person, and what came of it. It's looked for in that very conversation, and no AI reads it: context/research/letters-that-wait.md.
// Whenever it isn't sure, nothing is said. Nobody wants to remind somebody who has answered.
import { isPast } from '../day/in-letter.ts'
import type { At } from '../deeds/deed.ts'
import { wordsFor } from '../number-words.ts'
import { isMachine } from './machine.ts'
import { INBOXES, type Message } from './thread.ts'
import { asksSomething, GETS_MS } from './who-waits.ts'

/** Lies on a card that went out, as long as somebody still waits for what it asks. */
export type Awaits = {
  /** In which of their accounts, and which conversation. */ at: string
  thread: string
  /** Our server looked then, and nothing had come for days. */ late?: string
  /** They've been asked about that, and that's asked once. */ reminded?: true
  /** Others were asked the same at once. So it's told when everybody has answered: round.ts. */ many?: true
  /** With `many`: this one has answered, and when. */ came?: string
  /** With `many`: everybody has, and they know. */ seen?: true
  /** With `many`: they don't wait for it any more. */ over?: true
}
/** What of it lies on the card. Where it went is beside it already. */
export type Waiting = Omit<Awaits, 'at' | 'thread'>

const HOUR_MS = 3_600_000,
  DAY_MS = 24 * HOUR_MS,
  /** What was looked up this morning says nothing about tonight. Then it's looked again before anybody is asked. */
  IS_FRESH_MS = 3 * HOUR_MS,
  /** After that nobody waits for it any more. */ LASTS_MS = 14 * DAY_MS,
  /** That app's clock and ours. */ CLOCKS_MS = 60_000

type Went = { to: readonly { name: string; address?: string }[]; words: string; logo: unknown }
/** With several in one email nobody knows who it's for. */
export const awaitsAnswer = ({ to, words, logo }: Went) =>
  to.length === 1 &&
  (INBOXES as readonly unknown[]).includes(logo) &&
  !isMachine({ address: to[0]!.address }) &&
  asksSomething(words)

export const isStale = (went: number, now: number) => now - went > LASTS_MS
/** It's time to look whether somebody has to be reminded, and nobody has lately. */
export const isToLookFor = (went: number, { late, came, reminded, over }: Waiting, now: number) =>
  !came && !reminded && !over && now - went >= GETS_MS && !(late && now - Date.parse(late) < IS_FRESH_MS)

/** `answer`: somebody said something after it. `more`: nobody did, and they've written there again themselves. Nothing, when it's still the last word. */
export function cameOfIt(
  said: readonly Message[],
  went: number,
): { is: 'answer'; last: string; when: string } | { is: 'more' } | undefined {
  const isOurs = ({ isMine, at }: Message) => isMine === true && Date.parse(at) <= went + CLOCKS_MS,
    asked = said.findLastIndex(isOurs),
    // Longer ago than what that app still shows: then only what's later counts.
    after = asked < 0 ? said.filter(({ at }) => Date.parse(at) > went) : said.slice(asked + 1),
    answer = after.findLast((one) => !one.isMine && !one.isMachine)
  if (answer) return { is: 'answer', last: answer.id, when: answer.at }
  return after.some(({ isMine }) => isMine) ? { is: 'more' } : undefined
}

type Asked = { awaits?: Awaits | undefined; words: string; about?: string | undefined; stoodAt: string }
/** Nobody has answered, and it still makes sense to ask: "Lunch tomorrow?" doesn't, two days later. */
export function mayRemind({ awaits, words, about, stoodAt }: Asked, here: At) {
  const late = awaits?.late && Date.parse(awaits.late)
  const isDone = awaits?.came || awaits?.reminded || awaits?.over
  return Boolean(late && !isDone && here.now - late < IS_FRESH_MS && !isPast({ words, about, at: stoodAt }, here))
}
/** "Two days without an answer" */
export function saysHowLong(stoodAt: string, now: number) {
  const days = Math.max(1, Math.floor((now - Date.parse(stoodAt)) / DAY_MS)),
    many = wordsFor(days)
  return `${many.charAt(0).toUpperCase()}${many.slice(1)} ${days === 1 ? 'day' : 'days'} without an answer`
}

/** "Dinner at mine on Sunday? Can you come?" is asked again as it was. Nobody sends three paragraphs twice: for those somebody writes a line that says what it was about. */
const SHORT = 240
export const isShortEnough = (words: string) => words.length <= SHORT
