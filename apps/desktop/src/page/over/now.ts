// Everything Kakite can be doing over the screen. One thing at a time.
import type { ReactNode } from 'react'
import type { Asks } from '../../contract.ts'

export type Act = { says: ReactNode; does: () => void }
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

export type Now =
  | { is: 'away' }
  /** The camera is on. `stays` after the last thing: "What's next?" */
  | { is: 'signing'; stays: boolean }
  | { is: 'writing'; words: string }
  | Line
  /** They weren't in a box, or they've gone somewhere else since. */
  | { is: 'waits'; words: string; why: 'nowhere' | 'elsewhere' }
  /** The Mac has to be told once that Kakite may write. */
  | { is: 'letMe'; words: string; asks: Asks }
  | { is: 'typing' }
