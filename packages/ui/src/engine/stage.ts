// What stands on the stage besides the talk itself: whether you type, what Kakite answered you, whether they show a sign, and where the talk's own page is.
// The notch draws the black and the window draws what's under it. They're two pages, so both read it here.
import { newStore } from '@kakite/core/store'
import type { Page } from '@kakite/core/talk/who-stands-where'
import type { Engine } from './engine.ts'
import type { Way } from './say.ts'

/** What Kakite said to your question. Nobody else hears it, and it's never kept with the talk. */
export type Answer = {
  says: string
  /** Over it, smaller: "I'll remember". */ small?: string | undefined
  /** Under it: where, with whom. */ more?: readonly string[] | undefined
  /** These are your own words, so they stand in your letters, and nobody signs them. */ isYours?: boolean | undefined
  undo?: (() => void) | undefined
  acts?: readonly (Pick<Way, 'says' | 'does'> & { isMain?: boolean | undefined })[] | undefined
  /** It's a card like everywhere else, and whoever draws the stage has it. */ isCard?: boolean | undefined
}
/** How low the black hangs, and how far it reaches to both sides: on the Mac's screen, or in the browser's window. */
export type Black = { left: number; right: number; bottom: number }
type OnStage = {
  /** The line to type in is open. */ isTyping?: boolean | undefined
  isTheirSign?: boolean | undefined
  answer?: Answer | undefined
}

export function newStage(engine: Engine) {
  const on = newStore<OnStage>({}),
    /** The talk's page is open, and here it lies on the screen. Without it the talk is small, over whatever else they look at. */
    page = newStore<Page | undefined>(undefined),
    /** Whoever draws the black says how much of the page it covers, and the page leaves that free. */
    black = newStore<Black | undefined>(undefined),
    put = (to: Partial<OnStage>) => on.set({ ...on.now(), ...to })
  let stopsTrying: (() => void) | undefined

  /** `is`: nothing said means the other way round, as a button does it. */
  const types = (is = !on.now().isTyping) => put({ isTyping: is, isTheirSign: undefined })
  /** Somebody who talks shows a sign to your camera. It's read once, and stands there as theirs. */
  function theySign(is = true) {
    stopsTrying?.()
    stopsTrying = undefined
    put({ isTheirSign: is || undefined, isTyping: false })
    const { talk } = engine.room.here.now()
    if (!is || !talk) return
    stopsTrying = talk.tries((words) => {
      theySign(false)
      talk.typed(words)
    })
  }

  return {
    on,
    page,
    black,
    types,
    theySign,
    answers: (answer: Answer | undefined) => put({ answer }),
    /** A new talk, or none any more. */
    begins() {
      theySign(false)
      on.set({})
    },
  }
}
