// One short line at the bottom, for what just happened and can be undone. Anything may say one, and `frame/note.tsx` shows it.
import { asFault } from '@kakite/core/faults'
import { createContext, use, type RefObject } from 'react'

export type Said = {
  words: string
  undo?: () => void
  /** It lies in the bin now, and that's drawn beside it. */ isBin?: boolean
  act?: { says: string; does: () => void }
  /** It's safe here and goes later by itself, so an Undo that still stands there isn't pushed away. */ isLater?: boolean
}
/** Why something they changed isn't on the server yet. */
export const notYet = (error: unknown): Said => {
  const { says, again, code } = asFault(error)
  return { words: says, isLater: again && code !== 'only-on-this-page' }
}
export const NoteContext = createContext<(said?: Said) => void>(() => {})
/** With nothing to say, what's still there goes: its Undo isn't about what they see any more. */
export const useNote = () => use(NoteContext)
/** Whoever signs takes a line that has nothing to press. They stand there with the same words under them, so it isn't on the screen twice. */
export const TakesContext = createContext<RefObject<((words: string) => boolean) | undefined>>({ current: undefined })
