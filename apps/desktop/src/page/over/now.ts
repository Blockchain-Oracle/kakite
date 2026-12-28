// Everything Kakite can be doing over the screen. One thing at a time.
import type { Made } from '@kakite/ui/making'
import type { ReactNode } from 'react'
import type { Asks } from '../../contract.ts'

export type Act = { says: ReactNode; does: () => void; /** Only there for who wants it. */ aside?: boolean }
/** One line, and what can be pressed on it. The first one is what most people want. */
export type Line = {
  is: 'line'
  says: string
  mark?: 'done' | 'lock'
  acts?: Act[]
  /** What comes after it, when nobody presses anything. */
  next: () => void
  /** It has something to press, so it stays longer. */
  stays?: 'long'
}

/** What they asked about something they selected, and what I said. */
export type Answer = { is: 'answer'; asked: string; made: Made; /** The words it's about. */ of?: string | undefined; /** It was words of theirs: they may have wanted them changed. */ change?: () => void }

export type Now =
  | { is: 'away' }
  /** The camera is on. `stays` after the last thing: "What's next?" The answer to that can still be read then, and asked about. */
  | { is: 'signing'; stays: boolean; under?: Answer }
  | Answer
  /** The old words beside the new ones. */
  | { is: 'changes'; made: Made; asked: string }
  | { is: 'writing'; words: string }
  | Line
  /** They weren't in a box, or they've gone somewhere else since. Or it's a new version of words that are already in one. */
  | { is: 'waits'; words: string; why: 'nowhere' | 'elsewhere' | 'changed' | 'readOnly' | 'tooLong' | 'link'; /** The words they'd take the place of. */ old?: string | undefined; /** What there still is to say, once they're in. */ after?: (() => void) | undefined }
  /** The Mac has to be told once that Kakite may write. */
  | { is: 'letMe'; words: string; asks: Asks }
  /** Only now does the shape take the keyboard. Before that, what they type is for the app underneath. */
  | { is: 'typing'; under?: Answer | undefined }
