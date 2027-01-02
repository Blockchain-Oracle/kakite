// What's said beside whoever signs to you: that they're on their way, that nobody has room, that it's only the short version. And when their words stand under them.
import type { Fault } from '../faults.ts'
import type { AnswersIn } from '../ways.ts'
import { comesByItself, type SignerNow } from './signer-now.ts'

export type SignerTells = {
  says: string
  small?: string
  /** All of it in words. Nobody signs it, and it stands nowhere else. */ words?: string
  /** What goes on with it. `by itself`: it's tried again, and nobody has to press. */
  can?: 'try again' | 'sign in' | 'by itself'
  /** It's only about what's signed. On a paper “All of it” in its last row says it already. */ isQuiet?: boolean
}
const FULL = 'Everybody’s signing right now. The words are here, somebody comes in a moment.'

export function tellsOfSigner({
  now,
  fault: before,
  says,
  isShort,
  isLate,
  wasFull,
  isOnScreen,
  words,
}: {
  /** Nothing yet: it's being made short first. */ now?: Pick<SignerNow, 'phase' | 'isThere' | 'fault'> | undefined
  /** It didn't even come to signing. */ fault?: Fault | undefined
  /** What they should know about it. */ says?: string | undefined
  isShort: boolean
  /** They've waited for a while. */ isLate: boolean
  /** It's being tried once more. */ wasFull: boolean
  /** What's signed stands there, word for word. */ isOnScreen: boolean
  words: string
}): SignerTells | undefined {
  const fault = before ?? (now?.phase === 'words' ? now.fault : undefined),
    isComing = !now || (now.phase === 'coming' && !now.isThere),
    all = isOnScreen || !now ? undefined : words
  if (fault?.code === 'sign-in-first') return { says: fault.says, can: 'sign in' }
  // Another language is read first, and that's what didn't work.
  if (before)
    return {
      says: 'I can’t read this language right now.',
      small: before.says,
      ...(before.again && { can: 'try again' }),
    }
  if (comesByItself(now) || (isComing && wasFull)) return { says: FULL, can: 'by itself', ...(all && { words: all }) }
  if (now?.phase === 'words')
    return {
      says: fault?.says ?? 'The signer can’t come right now.',
      ...(fault?.again && { can: 'try again' }),
      ...(all && { words: all }),
    }
  if (isComing) return isLate ? { says: 'Signing is on its way.' } : undefined
  if (now.phase === 'done') return undefined
  if (says) return { says }
  return isShort ? { says: 'The short version.', isQuiet: true } : undefined
}

/** Whoever reads beside the signs sees the words. Under the signer they only stand when they stand nowhere else. */
export const wordsUnderThem = ({ isOnScreen, answers }: { isOnScreen: boolean; answers: AnswersIn }) =>
  !isOnScreen && answers !== 'signs'
