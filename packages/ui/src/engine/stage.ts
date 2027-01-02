// What stands on the stage besides the talk itself: whether you type, what Kakite answered you, whether they show a sign, and where the talk's own page is.
// The notch draws the black and the window draws what's under it. They're two pages, so both read it here.
import { newStore } from '@kakite/core/store'
import type { TheyDo } from '@kakite/core/talk/what-stands'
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
  theirs?: TheyDo | undefined
  answer?: Answer | undefined
  /** You want to say something in a meeting, and haven't picked how. */ wantsTurn?: boolean | undefined
  /** In this talk you'd rather read, so nobody signs. */ isOnlyRead?: boolean | undefined
  /** What just came of something you pressed. It goes by itself. */ done?: string | undefined
}
/** Long enough to read where it is now. */
const DONE_MS = 4_200

export function newStage(engine: Engine) {
  const on = newStore<OnStage>({}),
    /** The talk's page is open, and here it lies on the screen. Without it the talk is small, over whatever else they look at. */
    page = newStore<Page | undefined>(undefined),
    /** Whoever draws the black says how much of the page it covers, and the page leaves that free. */
    black = newStore<Black | undefined>(undefined),
    put = (to: Partial<OnStage>) => on.set({ ...on.now(), ...to })
  let stopsTrying: (() => void) | undefined, goes: ReturnType<typeof setTimeout> | undefined

  /** `is`: nothing said means the other way round, as a button does it. */
  const types = (is = !on.now().isTyping) => put({ isTyping: is, theirs: undefined, wantsTurn: false })
  /** Somebody who talks shows a sign to your camera. It's read once, and stands there as theirs. */
  function theySign(is = true) {
    stopsTrying?.()
    stopsTrying = undefined
    put({ theirs: is ? { is: 'their sign' } : undefined, isTyping: false })
    const { talk } = engine.room.here.now()
    if (!is || !talk) return
    stopsTrying = talk.tries((words) => {
      theySign(false)
      talk.typed(words)
    })
  }

  /** They'd rather type, on this computer. */
  function theyType(is = on.now().theirs?.is !== 'they type') {
    theySign(false)
    if (is) put({ theirs: { is: 'they type' } })
  }
  /** They learn a sign from you. Empty: you still pick which one. */
  function teaches(words: string | undefined) {
    theySign(false)
    const its = words?.trim()
    if (its !== undefined)
      put({ theirs: { is: 'they learn', words: its.charAt(0).toLocaleUpperCase() + its.slice(1) } })
  }
  /** A chat in another app can't be written in from here, so it's in their hand. */
  function copies(words: string) {
    void navigator.clipboard.writeText(words)
    clearTimeout(goes)
    put({ done: 'Copied. Put it in the chat.', wantsTurn: false })
    goes = setTimeout(() => put({ done: undefined }), DONE_MS)
  }
  const onlyReads = (is: boolean) => {
    engine.room.here.now().talk?.reads(is)
    put({ isOnlyRead: is })
  }
  engine.me.whenLeft(() => theySign(false))

  return {
    on,
    page,
    black,
    types,
    theySign,
    theyType,
    teaches,
    copies,
    onlyReads,
    wantsTurn: (is: boolean) => put({ wantsTurn: is, isTyping: false }),
    answers: (answer: Answer | undefined) => put({ answer }),
    /** A new talk, or none any more. What they asked to be shown, or wanted to type, they asked before there was one. */
    begins() {
      const { theirs } = on.now()
      theySign(false)
      on.set({ theirs: theirs?.is === 'their sign' ? undefined : theirs })
    },
  }
}
