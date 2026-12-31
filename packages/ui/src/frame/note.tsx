// One short line at the bottom, for what just happened and can be undone.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { NoteContext, TakesContext, type Said } from '../use/note.ts'

const STAYS_MS = 6_000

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
