// One short line at the bottom, for what just happened and can be undone.
import { asFault } from '@kakite/core/faults'
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

const STAYS_MS = 6_000

export type Said = {
  words: string
  undo?: () => void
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

export function NoteAround({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<Said>(),
    there = useRef<Said>(undefined)
  useEffect(() => {
    there.current = said
  }, [said])
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!said || held) return
    const timer = setTimeout(() => setSaid(undefined), STAYS_MS)
    return () => clearTimeout(timer)
  }, [said, held])
  const takes = useRef<(words: string) => boolean>(undefined),
    say = useCallback((it?: Said) => {
      if (it?.isLater && there.current?.undo) return
      setSaid(it && !it.act && !it.undo && takes.current?.(it.words) ? undefined : it)
    }, [])
  const act = said?.act ?? (said?.undo && { says: 'Undo', does: said.undo })
  const hold = {
    onPointerEnter: () => setHeld(true),
    onPointerLeave: () => setHeld(false),
    onFocus: () => setHeld(true),
    onBlur: () => setHeld(false),
  }
  return (
    <NoteContext value={say}>
      <TakesContext value={takes}>{children}</TakesContext>
      <div role="status">
        {said && (
          <p className="note" key={said.words} {...hold}>
            {said.words}
            {act && (
              <button
                type="button"
                className="dark"
                onClick={() => {
                  setSaid(undefined)
                  setHeld(false)
                  act.does()
                }}
              >
                {act.says}
              </button>
            )}
          </p>
        )}
      </div>
    </NoteContext>
  )
}
