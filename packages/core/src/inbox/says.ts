// What stands beside whoever waits, and what's said when nobody does. It has to be true: where nobody could look, that's said too.
import { invitesSays } from '../day/invite.ts'
import { listed } from '../listed.ts'
import { sinceWhen } from '../when.ts'
import { askedIn } from './what-they-ask.ts'
import type { Asks, Thread } from './thread.ts'
import { waitsSince } from './who-waits.ts'
import { lastOf, wordsIn } from './who-wrote.ts'

/** What's on the table: their words, or the ones nobody answered. */
export const openIn = (thread: Thread) => (lastOf(thread).isMine ? lastOf(thread).words : wordsIn(thread))
export const sinceIn = (thread: Thread, now?: Date) =>
  thread.invites
    ? invitesSays(thread.invites)
    : `${lastOf(thread).isMine ? 'no answer since' : 'since'} ${sinceWhen(waitsSince(thread), now)}`

/** What fits beside a name. */
const SHORT = 60,
  SENTENCES = /(?<=[.!?؟？])\s+|\n+/,
  A_QUESTION = /[?؟？]["”’)]*$/
/** The first thing they ask, and nothing around it. Without a question it's how it begins. */
export function shortIn(thread: Thread) {
  const words = openIn(thread).trim(),
    question = words.split(SENTENCES).find((one) => A_QUESTION.test(one.trim()))
  return question?.trim() ?? askedIn(words.replaceAll(/\s+/g, ' '), SHORT)
}

/** People write to each other there, and nobody can connect it. In this order, because only the first two are named. Every Mac has Messages, so it comes last. */
const ONLY_THERE = [
    'WhatsApp',
    'Telegram',
    'Signal',
    'Messenger',
    'WeChat',
    'LINE',
    'Viber',
    'KakaoTalk',
    'Discord',
    'Messages',
  ],
  MOST_NAMED = 2
/** Of what's on this computer, where no rule and no connection can look. */
export const cannotLookIn = (installed: readonly string[]) =>
  ONLY_THERE.filter((name) => installed.includes(name)).slice(0, MOST_NAMED)

type Looked = {
  asks: Asks
  /** Where somebody looked. */ fine: readonly string[]
  /** One of them didn't answer, or there was more than anybody read. */ isMissing?: boolean
  isPart?: boolean
  /** On this computer, and out of reach. */ cannot: readonly string[]
  /** They asked about invitations, so only calendars were looked through. */ isInvites?: boolean
}
export function saysNobody({ asks, fine, isMissing, isPart, cannot, isInvites }: Looked): {
  says: string
  small: string
} {
  if (isInvites)
    return {
      says: isPart ? 'I found no invitation.' : `No invitations${isMissing ? ` in ${listed(fine)}` : ''}.`,
      small: isPart ? 'There’s more than I could look through.' : 'I looked two months ahead.',
    }
  const isNever = asks === 'never',
    where = listed(fine),
    not = cannot.length ? `I can’t look in ${cannot.join(' or ')}.` : ''
  if (isPart)
    return {
      says: isNever ? 'I found nobody who didn’t answer.' : 'I found nobody who’s waiting.',
      small: ['There’s more than I could look through.', not].filter(Boolean).join(' '),
    }
  // “In Gmail” stands in it, so nobody takes it for everywhere.
  if (isMissing)
    return {
      says: isNever ? `Everybody answered you in ${where}.` : `Nobody’s waiting for you in ${where}.`,
      small: not,
    }
  return {
    says: isNever ? 'Everybody answered you.' : 'Nobody’s waiting for you.',
    small: [`I looked in ${where}.`, not].filter(Boolean).join(' '),
  }
}
