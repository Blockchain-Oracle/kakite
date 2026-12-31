// What can be asked about a line of a talk.
import type { Line, Theirs, Yours } from './kinds.ts'
import { TALK } from './numbers.ts'
import { CUT, ME, saidBy } from './people.ts'
import type { State } from './state.ts'
import { saidUpTo } from './steer.ts'

/** What may say the opposite isn't signed, until they say so. That they've read it isn't that. */
export const isLost = ({ lost, isSure }: Theirs) => Boolean(lost && !isSure)
export const toSign = (one: Theirs) => (isLost(one) ? TALK.notSure : (one.english ?? one.words))

/** All of a sentence, also when it was cut because two of them said it. */
export const piecesOf = (lines: readonly Line[], id: string) =>
  lines.filter((one): one is Theirs => one.by === 'them' && (one.id === id || one.id.startsWith(`${id}${CUT}`)))

/** Somebody has heard all of it, whatever became of it afterwards. */
export const asHeard = (one: Yours): Yours => ({
  ...one,
  is: 'said',
  isCut: false,
  upTo: (one.theirs ?? one.words).length,
})

/** For whoever makes it short. One line each, so nobody can write a line for somebody else. */
export const written = ({ now, ways }: State, one: Line) =>
  `${one.by === 'you' ? (ways().name ?? ME) : (saidBy(now, one)?.name ?? 'They')}: ${(one.by === 'them' ? (one.english ?? one.words) : one.isCut ? `${saidUpTo(one.theirs ?? one.words, one.upTo)}…` : one.words).replaceAll(/\s+/g, ' ')}`
