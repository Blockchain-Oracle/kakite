// Everything Kakite can be doing over the screen. One thing at a time.
import type { Made } from '@kakite/ui/data/making'
import type { Versions } from '@kakite/ui/data/versions'
import type { Act, OneLine } from '@kakite/ui/moments/line'
import type { ReactNode } from 'react'
import type { Asks } from '../../contract.ts'

export type Line = OneLine & {
  is: 'line'
  /** Nobody asked for it, so it goes when others look at the screen. */ automatic?: true
  /** The words of theirs it asks about, marked where they stand. */ marks?: string | undefined
  /** What comes after it, when nobody presses anything. */ next: () => void
}

/** What they asked about something they selected, or about their screen, and what I said. `acts` are for when it was meant another way, or for picking one of two. */
export type Answer = {
  is: 'answer'
  asked: string
  made: Made
  /** The words it's about. */ of?: string | undefined
  acts?: Act[]
}

/** Their words were put another way, and every way they were put can stand there again. */
export type Versioned = Versions & {
  is: 'versions'
  small?: string | undefined
  acts: Act[]
  pick: (at: number) => void
  next: () => void
}

/** What can stand under their small picture. */
export type Below = Answer | Line | Says | Versioned

/** Something with a life of its own: a job, a card that waits for a yes, a timer. */
export type Says = {
  is: 'says'
  what: ReactNode
  /** The card it is, so it isn't shown as waiting too. */ of?: string | undefined
  automatic?: true
  /** What the camera asks for meanwhile. */ asks?: string | undefined
  /** The words of theirs it asks about, marked where they stand. */ marks?: string | undefined
  /** What they selected, when this is about it anyway. */ about?: string | undefined
  /** What there is to say about it, under it. */ more?: ReactNode
}

export type Now =
  | { is: 'away' }
  /** The camera is on. `stays` after the last thing: "What's next?" The answer to that can still be read then, and asked about, and a drawing put right. */
  | { is: 'signing'; stays: boolean; under?: Below | undefined }
  | Below
  | { is: 'writing'; words: string; /** The app whose window it's reading. */ looksAt?: string }
  /** They weren't in a box, or they've gone somewhere else since. Or it's a new version of words that are already in one. */
  | {
      is: 'waits'
      copied?: boolean
      words: string
      why: 'nowhere' | 'elsewhere' | 'changed' | 'readOnly' | 'tooLong' | 'link' | 'orders'
      /** What stands on the link that would go. */ link?: string | undefined
      /** The words they'd take the place of. */ old?: string | undefined
      /** Whose words these are. A letter that's in the box isn't waiting any more. */ of?: Made | undefined
      /** What there still is to say, once they're in. */ after?: (() => void) | undefined
      /** They had a line of somebody else's selected, so it's an answer to that. */ answers?: boolean
      /** It could have been for Kakite, and this does it. */ instead?: (() => void) | undefined
    }
  /** The Mac has to be told once that Kakite may write. */
  | {
      is: 'letMe'
      words: string
      asks: Asks
      /** It was to see their screen, and this goes on with it. */ goOn?: () => void
    }
  /** Only now does the shape take the keyboard. Before that, what they type is for the app underneath. */
  | { is: 'typing'; under?: Below | undefined }
