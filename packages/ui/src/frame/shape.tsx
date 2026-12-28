// Kakite itself: the black shape. It asks, it answers, and it grows for what it has to say.
import { Hand, ImagePlus } from 'lucide-react'
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useLeft } from '../data/me.ts'
import { Reply } from '../parts/reply.tsx'
import { setCamera } from '../data/signing.ts'
import { device } from '../data/this-device.ts'
import { useKeep } from './keep.tsx'
import { canGiveWindow, Give, PictureFile } from './seen.tsx'
import { DropHere, Shown, ShowingContext, useShowing } from './showing.tsx'
import { ShapeContext, USUAL, WordsContext, type Ask, type SignFor } from './shape-context.ts'
import { Signing, type Signed } from './signing.tsx'
import { startedByMistake, useWaves } from './waves.ts'

export function ShapeAround({ path, children }: { path: string; children: ReactNode }) {
  const [ask, setAsk] = useState<Ask>(USUAL)
  const [answer, setAnswer] = useState<ReactNode>(null)
  const [words, setWords] = useState('')
  const [signing, setSigning] = useState<Partial<SignFor> & { byWave?: boolean }>()
  const here = `${path} ${useLeft()}`, [at, setAt] = useState(here)
  // Somewhere else, or somebody else: what it said before belongs to where you were, and to who that was.
  if (at !== here) { setAt(here); setAnswer(null); setWords(''); setSigning(undefined) }

  const showing = useShowing(here, () => setAnswer(null)), { given } = showing.now
  const file = useRef<HTMLInputElement>(null)
  // With a picture there, your words are about that and look for nothing.
  const finds = ask.finds && !given, says = given ? 'Ask me about this' : ask.says
  const keep = useKeep(setAnswer, path, showing)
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
    // A place that looks for things: what you signed goes where you'd have typed it.
    else if (finds) setWords(said.replace(/[.!?]+$/, ''))
    else void keep(said, { signed })
  }

  const waves = useWaves(!signing, () => { setAnswer(null); setSigning({ byWave: true }) })
  const close = () => {
    setSigning(undefined)
    if (signing?.byWave && startedByMistake()) setAnswer(<WavesTooEasily leave={() => setAnswer(null)} />)
  }

  // The key that works everywhere. The first press starts, and the next one says "I'm done", like Enter.
  const byKey = useEffectEvent(() => { if (signing) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); else { setAnswer(null); setSigning({}) } })
  useEffect(() => device().hearSign?.(() => byKey()), [])

  const answered = Boolean(answer) && !signing
  const byEscape = useEffectEvent(() => { showing.stopWaiting(); setAnswer(null) })
  useEffect(() => {
    if (!answered) return
    const shut = (press: KeyboardEvent) => {
      if (press.key !== 'Escape' || press.defaultPrevented) return
      // It had the keyboard, and what had it is going.
      if (inside.current?.contains(document.activeElement)) inside.current.querySelector('input')?.focus()
      byEscape()
    }
    document.addEventListener('keydown', shut)
    return () => document.removeEventListener('keydown', shut)
  }, [answered])

  // The answer goes first, then what's drawn, and then the picture.
  const shut = useEffectEvent((press: KeyboardEvent) => { if (press.key === 'Escape' && !press.defaultPrevented) { if (showing.now.marks.length) showing.wipe(); else showing.close() } })
  const isOnlyPicture = Boolean(given) && !answer && !signing
  useEffect(() => { if (!isOnlyPicture) return; const pressed = (press: KeyboardEvent) => shut(press); document.addEventListener('keydown', pressed); return () => document.removeEventListener('keydown', pressed) }, [isOnlyPicture])

  return (
    <ShapeContext value={{ say: setAnswer, ask: setAsk, sign: setSigning, keep }}><ShowingContext value={showing}>
      <WordsContext value={words}>{children}</WordsContext>
      {given && <Shown key={given.picture} />}
      {showing.isOver && <DropHere />}
      <aside className={signing ? 'shape signing' : 'shape'} aria-label="Kakite" style={height ? { height } : undefined}>
        <div className="shape-clip">
          <div className="shape-in" ref={inside}>
            {signing && <Signing says={signing.says} got={got} close={close} type={type} />}
            <form className="ask" hidden={Boolean(signing)} onSubmit={(sent) => { sent.preventDefault(); const said = words.trim(); if (!said || finds) return; void keep(said, { typed: true }); setWords('') }}>
              <button type="button" className="hand" aria-label="Sign" data-waves={waves === 'off' ? undefined : waves} ref={hand} onClick={() => { setAnswer(null); setSigning({}) }}><Hand size={24} strokeWidth={2} aria-hidden /></button>
              <input aria-label={says} placeholder={waves !== 'off' && !finds && !given ? 'Wave, or type anything' : says} value={words} autoComplete="off" enterKeyHint={finds ? 'search' : 'send'} onChange={(typed) => setWords(typed.target.value)} />
              {!given && !ask.finds && <button type="button" className="give" aria-label="Give me a picture" title="Give me a picture" onClick={() => { if (canGiveWindow()) setAnswer(<Reply small="Drop one anywhere, or paste it" done={() => setAnswer(null)} more={<div className="gap"><Give /></div>}>What shall I look at?</Reply>); else file.current?.click() }}><ImagePlus size={22} aria-hidden /></button>}
              <PictureFile file={file} giveFile={showing.giveFile} />
            </form>
            <div role="status" hidden={Boolean(signing)}>{answer}</div>
          </div>
        </div>
      </aside>
    </ShowingContext></ShapeContext>
  )
}

/** Waving is only good while it's you who starts it. */
const WavesTooEasily = ({ leave }: { leave: () => void }) => (
  <Reply more={<div className="gap"><button type="button" className="dark white" onClick={() => { setCamera({ waves: false }); leave() }}>Stop waiting</button><button type="button" className="dark" onClick={leave}>Go on</button></div>}>Three false starts today. Stop waiting for a wave?</Reply>
)
