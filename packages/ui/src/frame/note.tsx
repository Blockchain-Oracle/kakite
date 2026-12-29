// One short line at the bottom, for what just happened and can be undone.
import { createContext, use, useEffect, useState, type ReactNode } from 'react'

const STAYS_MS = 6_000

export type Said = { words: string; undo?: () => void; act?: { says: string; does: () => void } }
export const NoteContext = createContext<(said?: Said) => void>(() => {})
/** With nothing to say, what's still there goes: its Undo isn't about what they see any more. */
export const useNote = () => use(NoteContext)

export function NoteAround({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<Said>()
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!said || held) return
    const timer = setTimeout(() => setSaid(undefined), STAYS_MS)
    return () => clearTimeout(timer)
  }, [said, held])
  const act = said?.act ?? (said?.undo && { says: 'Undo', does: said.undo })
  const hold = { onPointerEnter: () => setHeld(true), onPointerLeave: () => setHeld(false), onFocus: () => setHeld(true), onBlur: () => setHeld(false) }
  return (
    <NoteContext value={setSaid}>
      {children}
      <div role="status">
        {said && (
          <p className="note" key={said.words} {...hold}>
            {said.words}
            {act && <button type="button" className="dark" onClick={() => { setSaid(undefined); setHeld(false); act.does() }}>{act.says}</button>}
          </p>
        )}
      </div>
    </NoteContext>
  )
}
