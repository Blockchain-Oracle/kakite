// Kakite itself: the black shape. It asks, it answers, and it grows for what it has to say.
import { Hand } from 'lucide-react'
import { createContext, use, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** What the place you're in does with what you type. */
type Ask = { says: string; typed?: (words: string) => void }
type Shape = { say: (answer: ReactNode) => void; ask: (ask: Ask) => void }

const ShapeContext = createContext<Shape>({ say: () => {}, ask: () => {} })
export const useShape = () => use(ShapeContext)

const WordsContext = createContext('')
/** What's in the box right now, for a place that searches while you type. */
export const useWords = () => use(WordsContext)

const USUAL: Ask = { says: 'Sign or type anything' }
const NOT_YET = <Reply small="Signing isn’t built yet.">It’s next. Type it, and I’ll keep it.</Reply>

/** Tells the shape what this place asks for. */
export function useAsk({ says, typed }: Ask) {
  const { ask } = useShape()
  useEffect(() => { ask({ says, ...(typed && { typed }) }) }, [ask, says, typed])
}

export function Reply({ small, children, more }: { small?: ReactNode; children: ReactNode; more?: ReactNode }) {
  return (
    <div className="reply">
      <p>{small && <small>{small}</small>}{children}</p>
      {more}
    </div>
  )
}

export function ShapeAround({ path, children }: { path: string; children: ReactNode }) {
  const [ask, setAsk] = useState<Ask>(USUAL)
  const [answer, setAnswer] = useState<ReactNode>(null)
  const [words, setWords] = useState('')
  const [at, setAt] = useState(path)
  // Somewhere else: what it said before belongs to where you were.
  if (at !== path) { setAt(path); setAnswer(null); setWords('') }

  const inside = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number>()
  useLayoutEffect(() => {
    if (!inside.current) return
    const page = document.documentElement
    const look = new ResizeObserver(([seen]) => {
      const tall = seen?.borderBoxSize[0]?.blockSize
      setHeight(tall)
      // On a phone the short notes stand on top of the shape, however tall it is.
      page.style.setProperty('--shape-height', `${tall ?? 0}px`)
    })
    look.observe(inside.current)
    return () => { look.disconnect(); page.style.removeProperty('--shape-height') }
  }, [])

  const answered = Boolean(answer)
  useEffect(() => {
    if (!answered) return
    const close = (press: KeyboardEvent) => {
      if (press.key !== 'Escape' || press.defaultPrevented) return
      // It had the keyboard, and what had it is going.
      if (inside.current?.contains(document.activeElement)) inside.current.querySelector('input')?.focus()
      setAnswer(null)
    }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [answered])

  const [shape] = useState<Shape>(() => ({ say: setAnswer, ask: setAsk }))
  return (
    <ShapeContext value={shape}>
      <WordsContext value={words}>{children}</WordsContext>
      <aside className="shape" aria-label="Kakite" style={height ? { height } : undefined}>
        <div className="shape-clip">
          <div className="shape-in" ref={inside}>
            <form className="ask" onSubmit={(sent) => { sent.preventDefault(); const said = words.trim(); if (!said || !ask.typed) return; ask.typed(said); setWords('') }}>
              <button type="button" className="hand" aria-label="Sign" onClick={() => setAnswer(NOT_YET)}><Hand size={24} strokeWidth={2} aria-hidden /></button>
              <input aria-label={ask.says} placeholder={ask.says} value={words} autoComplete="off" enterKeyHint={ask.typed ? 'send' : 'search'} onChange={(typed) => setWords(typed.target.value)} />
            </form>
            <div role="status">{answer}</div>
          </div>
        </div>
      </aside>
    </ShapeContext>
  )
}
