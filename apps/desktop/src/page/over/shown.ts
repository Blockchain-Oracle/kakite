// Everything Kakite can be doing over the screen. One thing at a time.
import type { Made } from '@kakite/ui/data/making'
import type { ReactNode } from 'react'
import type { Asks, Selected } from '../../contract.ts'

export type Act = { says: ReactNode; does: () => void; /** Only there for who wants it. */ aside?: boolean }
/** One line, and what can be pressed on it. The first one is what most people want. */
export type Line = {
  is: 'line'
  automatic?: true
  says: string
  /** Smaller, under it. */
  small?: string | undefined
  mark?: 'done' | 'lock'
  acts?: Act[]
  /** What comes after it, when nobody presses anything. */
  next: () => void
  /** It has something to press, so it stays longer. `waits`: they're busy with something else, so it waits for them. */
  stays?: 'long' | 'waits'
  duration?: number
}

/** What they asked about something they selected, or about their screen, and what I said. `acts` are for when it was meant another way, or for picking one of two. */
export type Answer = {
  is: 'answer'
  asked: string
  made: Made
  /** The words it's about. */ of?: string | undefined
  acts?: Act[]
}

/** Something with a life of its own: a job, a card that waits for a yes, a timer. */
export type Says = {
  is: 'says'
  what: ReactNode
  automatic?: true
  /** What the camera asks for meanwhile. */ asks?: string | undefined
  /** What there is to say about it, under it. */ more?: ReactNode
}

export type Now =
  | { is: 'away' }
  /** The camera is on. `stays` after the last thing: "What's next?" The answer to that can still be read then, and asked about, and a drawing put right. */
  | { is: 'signing'; stays: boolean; under?: Answer | Line | Says | undefined }
  | Answer
  | Says
  /** The old words beside the new ones. */
  | {
      is: 'changes'
      made: Made
      asked: string
      /** What they had selected, when it was about that. */ about?: Selected | undefined
    }
  | { is: 'writing'; words: string; /** The app whose window it's reading. */ looksAt?: string }
  | Line
  /** They weren't in a box, or they've gone somewhere else since. Or it's a new version of words that are already in one. */
  | {
      is: 'waits'
      copied?: boolean
      words: string
      why: 'nowhere' | 'elsewhere' | 'changed' | 'readOnly' | 'tooLong' | 'link' | 'orders'
      /** The words they'd take the place of. */ old?: string | undefined
      /** Whose words these are. A letter that's in the box isn't waiting any more. */ of?: Made | undefined
      /** What there still is to say, once they're in. */ after?: (() => void) | undefined
    }
  /** The Mac has to be told once that Kakite may write. */
  | {
      is: 'letMe'
      words: string
      asks: Asks
      /** It was to see their screen, and this goes on with it. */ goOn?: () => void
    }
  /** Only now does the shape take the keyboard. Before that, what they type is for the app underneath. */
  | { is: 'typing'; under?: Answer | Line | Says | undefined }
