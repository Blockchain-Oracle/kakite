import { createContext, use, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ownerOf } from '../engine/kept/things.ts'
import { freshTyping } from '@kakite/core/now/offers'
import { useLeft, useMe } from '../use/me.ts'
import { NO_SLOTS, SlotsContext, type Slots } from '../use/slots.ts'

// This is an unsent draft. It can outlive its page, never the session that
// started it. A practice request can only enter here by an explicit press.
export type Letter = { words: string; to: string; saving?: boolean }
type Draft = {
  value: string
  typing: RefObject<ReturnType<typeof freshTyping>>
  guardEdit: () => () => boolean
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
  const typing = useRef(freshTyping())
  const [letter, editLetter] = useState<Letter>()
  const revision = useRef(0)
  const hasDraft = Boolean(value.trim() || letter)
  useEffect(() => {
    if (!hasDraft) return
    const leaving = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', leaving)
    return () => window.removeEventListener('beforeunload', leaving)
  }, [hasDraft])
  const guardEdit = () => {
    const at = revision.current
    return () => at === revision.current
  }
  const change = (words: string) => {
    revision.current++
    if (!words.trim()) typing.current = freshTyping()
    set(words)
  }
  // A failed request may give the sheet back, never over a later edit.
  const take = () => {
    const before = typing.current
    change('')
    const unchanged = guardEdit()
    return () => {
      if (unchanged()) {
        change(value)
        typing.current = before
      }
    }
  }
  return <DraftContext value={{ value, change, take, typing, guardEdit, letter, editLetter }}>{children}</DraftContext>
}

/** Whether what's being said stands on Home's paper. Everywhere else it's in the black shape. */
export const AnswerOnPaper = createContext(false)
type Sets = (node: HTMLElement | null) => void
/** Home's paper: where the answer stands, and where what belongs to it goes. */
export function usePaper() {
  const [answer, setAnswer] = useState<HTMLElement | null>(null),
    [rows, setRows] = useState<HTMLElement | null>(null),
    [starts, setStarts] = useState<HTMLElement | null>(null),
    [ends, setEnds] = useState<HTMLElement | null>(null)
  return {
    answer,
    slots: { rows, starts, ends },
    sets: { answer: setAnswer, rows: setRows, starts: setStarts, ends: setEnds },
  }
}
/** What Kakite says. `slots`: it stands on Home's paper. */
export const Stands = ({ slots, children }: { slots: Slots | undefined; children: ReactNode }) => (
  <AnswerOnPaper value={Boolean(slots)}>
    <SlotsContext value={slots ?? NO_SLOTS}>{children}</SlotsContext>
  </AnswerOnPaper>
)
type Composer = {
  continuingDraft: boolean
  isForKakite: (words: string) => boolean
  /** What lies on Home's paper. `id`: the job or the letter it is, when it's one you can go on about. `parts`: what's in it. `hint`: what the box under it says. */
  onPaper: { id: string | undefined; parts: readonly string[]; hint: string | undefined } | undefined
  paper: Record<'answer' | keyof Slots, Sets>
  endPreview?: (() => void) | undefined
  type: () => void
  start: () => void
  active: boolean
  hold: () => void
  clear: () => void
}
export const DeskTools = createContext<Composer | null>(null)
export const useDesk = () => use(DeskTools)!
