import { Hand } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react'
import { useLook } from '../data/look.ts'
import { instruction, people, type Representative } from './prompts.ts'

const timing = { arrive: 200, rest: 900, between: 1400, load: 8000, plays: 3, faceDelay: 250, fallback: 1500 }
export const reduced = () => document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion: reduce)').matches
const source = (clip: string) => '/first/' + clip + (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent) ? '.mov' : '.webm')

type Clip = { face: number; clip: string }
type Play = Clip & { play: boolean; ended: () => void; failed: () => void; duration?: (seconds: number) => void }

/** Keep the still visible until the first decoded frame. Never show an idle
 * stand-in when the film itself is unavailable. */
export function Film({ face, clip, play, ended, failed, duration }: Play) {
  const video = useRef<HTMLVideoElement>(null)
  const [moving, setMoving] = useState(false)
  const trouble = useEffectEvent(failed)
  useEffect(() => {
    const el = video.current
    if (!el || !play) return
    let active = true
    const timer = setTimeout(() => { if (active) trouble() }, timing.load)
    const start = () => {
      el.currentTime = 0
      void el.play().then(() => {
        if (!active) return
        clearTimeout(timer)
        const show = () => { if (active) setMoving(true) }
        if (el.requestVideoFrameCallback) el.requestVideoFrameCallback(show)
        else show()
      }).catch(() => { if (active) trouble() })
    }
    start()
    return () => { active = false; clearTimeout(timer); el.pause() }
  }, [play])
  return <>
    <img className={!moving || !play ? 'on' : ''} src={'/first/rest' + face + '.webp'} alt="" />
    <video ref={video} muted playsInline preload="metadata" src={source(clip)} aria-hidden="true"
      className={moving && play ? 'on' : ''} onLoadedMetadata={e => duration?.(e.currentTarget.duration)}
      onEnded={() => { setMoving(false); ended() }} onError={() => { if (play) failed() }} />
  </>
}

export function Instruction({ words, represents, finished, duration, between, once }: {
  words: string; represents?: Representative | undefined; finished?: (() => void) | undefined
  duration: (seconds: number) => void; between?: ((index: number) => void) | undefined; once: boolean
}) {
  const film = instruction(words, represents)
  const [phase, setPhase] = useState<'enter' | 'play' | 'wait' | 'away' | 'error'>('enter')
  const [played, setPlayed] = useState(0)
  const { still } = useLook()
  const done = useEffectEvent(() => finished?.())
  const nextFace = useEffectEvent(() => between?.(played - 1))
  const ready = Boolean(film)
  useEffect(() => {
    if (phase === 'away' || phase === 'play') return
    if (!ready || phase === 'error') {
      const id = setTimeout(done, timing.fallback)
      return () => clearTimeout(id)
    }
    const end = once || still || reduced() || played >= timing.plays
    const delay = phase === 'enter' ? timing.arrive : end ? timing.rest : timing.between + played * timing.rest
    const pause = phase === 'wait' && !reduced() ? setTimeout(nextFace, timing.faceDelay) : undefined
    const id = setTimeout(() => {
      if (phase === 'wait' && end) { setPhase('away'); done() }
      else setPhase('play')
    }, delay)
    return () => { clearTimeout(id); clearTimeout(pause) }
  }, [phase, ready, played, still, once])
  if (!film || phase === 'error') return null
  const replay = () => { setPlayed(timing.plays); setPhase('play') }
  return <>
    <div className={'fm-signer' + (phase === 'away' || phase === 'enter' ? ' away' : '')}
      onPointerEnter={() => { if (phase === 'wait') setPhase('play') }}>
      <Film {...film} duration={duration} play={phase === 'play'} ended={() => { setPlayed(n => n + 1); setPhase('wait') }} failed={() => setPhase('error')} />
    </div>
    {phase === 'away' && <button className="once-more" onClick={replay}><Hand aria-hidden />Sign it again</button>}
    <small className="film-status">Computer-generated signing · Not checked yet</small>
  </>
}

export function Faces({ active, choose }: { active?: number; choose?: (who: Representative) => void }) {
  const [pointed, point] = useState<number>()
  const [next, advance] = useState(-1)
  const pick = Boolean(choose)
  useEffect(() => {
    if (!pick || reduced() || pointed !== undefined) return
    const id = setTimeout(() => advance(0), timing.rest)
    return () => clearTimeout(id)
  }, [pick, pointed])
  return <div className={pick ? 'trio' : 'fm-faces'}>
    {people.map(({ id, face, clip, example }, i) => {
      const finish = () => { if (pointed === undefined) advance(i + 1) }
      const view = <span className="fm-fig" key={id}>
        <Film face={face} clip={clip} play={(pick ? (pointed ?? next) : active) === i} ended={finish} failed={finish} />
      </span>
      return choose ? <button key={id} onFocus={() => point(i)} onPointerEnter={() => point(i)} onClick={() => choose(id)}
        style={{ '--i': i } as CSSProperties}><b>{example}</b>{view}</button> : view
    })}
  </div>
}

export function Words({ words, mine = false, duration }: { words: string; mine?: boolean; duration: number }) {
  const parts = words.split(/\s+/)
  const line = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!mine || !line.current || reduced()) return
    const root = line.current
    const from = root.closest('.first-minute')?.querySelector('.first-camera')?.getBoundingClientRect()
    if (!from) return
    const ease = getComputedStyle(root).getPropertyValue('--slow')
    const step = Math.min(55, 800 / parts.length)
    const moves = Array.from(root.querySelectorAll('.fm-w'), (el, i) => {
      const to = el.getBoundingClientRect()
      const dx = from.x + from.width / 2 - to.x - to.width / 2
      const dy = from.bottom - to.y - to.height / 2
      return el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.12)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none', opacity: 1 }], { duration: 700, delay: i * step, easing: ease, fill: 'backwards' })
    })
    return () => moves.forEach(move => move.cancel())
  }, [mine, parts.length])
  return <h1 ref={line} tabIndex={-1} className={'fm-line' + (mine ? ' fm-yours' : '')}>
    <span className="fm-inked">{parts.map((word, i) => <span key={i}>{i > 0 && ' '}<span className="fm-w" style={{ '--d': (duration ? .3 + i / parts.length * duration * .8 : i * .05) + 's' } as CSSProperties}>{word}</span></span>)}
      {mine && <span className="fm-marker lit" aria-hidden><span>{words}</span></span>}
    </span>
  </h1>
}
