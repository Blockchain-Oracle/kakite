// One short line at the bottom, for what just happened and can be undone.
import { createContext, use, useEffect, useState, type ReactNode } from 'react'

const STAYS_MS = 6_000

type Said = { words: string; undo?: () => void }
const NoteContext = createContext<(said: Said) => void>(() => {})
export const useNote = () => use(NoteContext)

export function NoteAround({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<Said>()
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!said || held) return
    const timer = setTimeout(() => setSaid(undefined), STAYS_MS)
    return () => clearTimeout(timer)
  }, [said, held])
  const hold = { onPointerEnter: () => setHeld(true), onPointerLeave: () => setHeld(false), onFocus: () => setHeld(true), onBlur: () => setHeld(false) }
  return (
    <NoteContext value={setSaid}>
      {children}
      <div role="status">
        {said && (
          <p className="note" key={said.words} {...hold}>
            {said.words}
            {said.undo && <button type="button" className="dark" onClick={() => { said.undo?.(); setSaid(undefined); setHeld(false) }}>Undo</button>}
          </p>
        )}
      </div>
    </NoteContext>
  )
}
