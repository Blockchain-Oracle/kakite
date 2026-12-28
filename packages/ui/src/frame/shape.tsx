// Kakite itself: the black shape. It asks, it answers, and it grows for what it has to say.
import { Hand } from 'lucide-react'
import { createContext, use, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Reply } from '../parts/reply.tsx'
import { setCamera } from '../data/signing.ts'
import { Signing, type Signed } from './signing.tsx'
import { startedByMistake, useWaves } from './waves.ts'

/** What the place you're in does with what you sign or type. `signed` is only there when it was signed. */
type Ask = { says: string; typed?: (words: string, signed?: Signed) => void }
/** Signing that's for something else than the place you're in, like one word that was read wrong. */
type SignFor = { says: string; got: (words: string) => void }
type Shape = { say: (answer: ReactNode) => void; ask: (ask: Ask) => void; sign: (what: SignFor) => void }

const ShapeContext = createContext<Shape>({ say: () => {}, ask: () => {}, sign: () => {} })
export const useShape = () => use(ShapeContext)

const WordsContext = createContext('')
/** What's in the box right now, for a place that searches while you type. */
export const useWords = () => use(WordsContext)

const USUAL: Ask = { says: 'Sign or type anything' }

/** Tells the shape what this place asks for. */
export function useAsk({ says, typed }: Ask) {
  const { ask } = useShape()
  useEffect(() => { ask({ says, ...(typed && { typed }) }) }, [ask, says, typed])
}

export function ShapeAround({ path, children }: { path: string; children: ReactNode }) {
  const [ask, setAsk] = useState<Ask>(USUAL)
  const [answer, setAnswer] = useState<ReactNode>(null)
  const [words, setWords] = useState('')
  const [signing, setSigning] = useState<Partial<SignFor> & { byWave?: boolean }>()
  const [at, setAt] = useState(path)
  // Somewhere else: what it said before belongs to where you were.
  if (at !== path) { setAt(path); setAnswer(null); setWords(''); setSigning(undefined) }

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

  const hand = useRef<HTMLButtonElement>(null), was = useRef(false)
  useEffect(() => {
    // The part that had the keyboard is gone.
    if (was.current && !signing && document.activeElement === document.body) hand.current?.focus({ preventScroll: true })
    was.current = Boolean(signing)
  }, [signing])
  // At once, because a phone only opens its keys while your finger is still on the button.
  const type = () => { flushSync(() => setSigning(undefined)); inside.current?.querySelector<HTMLInputElement>('.ask input')?.focus() }
  const got = (said: string, signed: Signed) => {
    setSigning(undefined)
    if (signing?.got) signing.got(said)
    else if (ask.typed) ask.typed(said, signed)
    // A place that looks for things: what you signed goes where you'd have typed it.
    else setWords(said.replace(/[.!?]+$/, ''))
  }

  const waves = useWaves(!signing, () => { setAnswer(null); setSigning({ byWave: true }) })
  const close = () => {
    setSigning(undefined)
    if (signing?.byWave && startedByMistake()) setAnswer(<WavesTooEasily leave={() => setAnswer(null)} />)
  }

  const answered = Boolean(answer) && !signing
  useEffect(() => {
    if (!answered) return
    const shut = (press: KeyboardEvent) => {
      if (press.key !== 'Escape' || press.defaultPrevented) return
      // It had the keyboard, and what had it is going.
      if (inside.current?.contains(document.activeElement)) inside.current.querySelector('input')?.focus()
      setAnswer(null)
    }
    document.addEventListener('keydown', shut)
    return () => document.removeEventListener('keydown', shut)
  }, [answered])

  const [shape] = useState<Shape>(() => ({ say: setAnswer, ask: setAsk, sign: setSigning }))
  return (
    <ShapeContext value={shape}>
      <WordsContext value={words}>{children}</WordsContext>
      <aside className={signing ? 'shape signing' : 'shape'} aria-label="Kakite" style={height ? { height } : undefined}>
        <div className="shape-clip">
          <div className="shape-in" ref={inside}>
            {signing && <Signing says={signing.says} got={got} close={close} type={type} />}
            <form className="ask" hidden={Boolean(signing)} onSubmit={(sent) => { sent.preventDefault(); const said = words.trim(); if (!said || !ask.typed) return; ask.typed(said); setWords('') }}>
              <button type="button" className="hand" aria-label="Sign" data-waves={waves === 'off' ? undefined : waves} ref={hand} onClick={() => { setAnswer(null); setSigning({}) }}><Hand size={24} strokeWidth={2} aria-hidden /></button>
              <input aria-label={ask.says} placeholder={waves !== 'off' && ask.says === USUAL.says ? 'Wave, or type anything' : ask.says} value={words} autoComplete="off" enterKeyHint={ask.typed ? 'send' : 'search'} onChange={(typed) => setWords(typed.target.value)} />
            </form>
            <div role="status" hidden={Boolean(signing)}>{answer}</div>
          </div>
        </div>
      </aside>
    </ShapeContext>
  )
}

/** Waving is only good while it's you who starts it. */
const WavesTooEasily = ({ leave }: { leave: () => void }) => (
  <Reply more={<div className="gap"><button type="button" className="dark white" onClick={() => { setCamera({ waves: false }); leave() }}>Stop waiting</button><button type="button" className="dark" onClick={leave}>Go on</button></div>}>I started by mistake three times today. Should I stop waiting for a wave?</Reply>
)
