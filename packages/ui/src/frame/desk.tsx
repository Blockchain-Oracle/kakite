import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLeft, useMe } from '../data/me.ts'
import { ownerOf } from '../data/things.ts'

// This is an unsent draft. It can outlive its page, never the session that
// started it. A practice request can only enter here by an explicit press.
export type Letter = { words: string; to: string; saving?: boolean }
type Draft = {
  value: string
  change: (words: string) => void
  take: () => () => void
  letter?: Letter
  editLetter: (letter?: Letter) => void
}
const DraftContext = createContext<Draft | null>(null)
export const useDeskDraft = () => use(DraftContext)!

export function DeskDraft({ children }: { children: ReactNode }) {
  // Anonymous use and the guest it creates share the same local queue.
  // Crossing into a signed-in account drops even an in-flight reply.
  const owner = ownerOf(useMe().data?.person)
  return <Session key={useLeft() + '/' + (owner ?? 'guest')}>{children}</Session>
}

function Session({ children }: { children: ReactNode }) {
  const [value, set] = useState('')
  const [letter, editLetter] = useState<Letter>()
  const revision = useRef(0)
  const hasDraft = Boolean(value.trim() || letter)
  useEffect(() => {
    if (!hasDraft) return
    const leaving = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', leaving)
    return () => window.removeEventListener('beforeunload', leaving)
  }, [hasDraft])
  const change = (words: string) => { revision.current++; set(words) }
  // A failed request may give the sheet back, never over a later edit.
  const take = () => {
    change('')
    const at = revision.current
    return () => { if (at === revision.current) change(value) }
  }
  return <DraftContext value={{ value, change, take, letter, editLetter }}>{children}</DraftContext>
}

// The answer stays mounted once. Only Home supplies a sheet to put it on.
export const AnswerOnPaper = createContext<HTMLDivElement | null>(null)
type Composer = { isForKakite: (words: string) => boolean; onPaper: string | undefined; paper: (node: HTMLDivElement | null) => void; endPreview?: (() => void) | undefined; type: () => void; start: () => void; active: boolean; hold: () => void; clear: () => void }
export const DeskTools = createContext<Composer | null>(null)
export const useDesk = () => use(DeskTools)!
