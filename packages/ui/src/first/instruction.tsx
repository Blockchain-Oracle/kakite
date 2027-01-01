import { Film } from '../parts/local-film.tsx'
import { Hand } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type CSSProperties } from 'react'
import { useLook } from '../use/look.ts'
import { instruction, people, type Representative } from './prompts.ts'
import { reduced } from '../use/reduced.ts'

const timing = { arrive: 200, rest: 900, between: 1400, plays: 3, faceDelay: 250, fallback: 1500, othersLeave: 450 }
export function Instruction({
  words,
  represents,
  finished,
  duration,
  between,
  once,
}: {
  words: string
  represents?: Representative | undefined
  finished?: (() => void) | undefined
  duration: (seconds: number) => void
  between?: ((index: number) => void) | undefined
  once: boolean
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
    const end = once || represents || still || reduced() || played >= timing.plays
    const delay = phase === 'enter' ? timing.arrive : end ? timing.rest : timing.between + played * timing.rest
    const pause = phase === 'wait' && !reduced() ? setTimeout(nextFace, timing.faceDelay) : undefined
    const id = setTimeout(() => {
      if (phase === 'wait' && end) {
        setPhase('away')
        done()
      } else setPhase('play')
    }, delay)
    return () => {
      clearTimeout(id)
      clearTimeout(pause)
    }
  }, [phase, ready, played, still, once, represents])
  if (!film || phase === 'error') return null
  // Somebody who doesn't sign gets each film once, and nothing asks them to watch it again.
  const replay = () => {
    setPlayed(timing.plays)
    setPhase('play')
  }
  return (
    <>
      <div
        className={'fm-signer' + (phase === 'away' || phase === 'enter' ? ' away' : '')}
        onPointerEnter={() => {
          if (phase === 'wait') setPhase('play')
        }}
      >
        <Film
          {...film}
          duration={duration}
          play={phase === 'play'}
          ended={() => {
            setPlayed((n) => n + 1)
            setPhase('wait')
          }}
          failed={() => setPhase('error')}
        />
      </div>
      {phase === 'away' && !represents && (
        <button className="once-more" onClick={replay}>
          <Hand aria-hidden />
          Sign it again
        </button>
      )}
    </>
  )
}

export function Faces({ active, choose }: { active?: number; choose?: (who: Representative) => void }) {
  const [pointed, point] = useState<number>()
  const [next, advance] = useState(-1)
  const [picked, take] = useState<Representative>()
  const pick = Boolean(choose)
  const chosen = useEffectEvent((who: Representative) => choose?.(who))
  useEffect(() => {
    if (!picked) return
    const id = setTimeout(() => chosen(picked), timing.othersLeave)
    return () => clearTimeout(id)
  }, [picked])
  useEffect(() => {
    if (!pick || reduced() || pointed !== undefined) return
    const id = setTimeout(() => advance(0), timing.rest)
    return () => clearTimeout(id)
  }, [pick, pointed])
  return (
    <div className={pick ? 'trio' : 'fm-faces'} data-picked={picked && ''}>
      {people.map(({ id, face, clip, example }, i) => {
        const finish = () => {
          if (pointed === undefined) advance(i + 1)
        }
        const view = (
          <span className="fm-fig" key={id}>
            <Film
              face={face}
              clip={clip}
              play={(pick ? (pointed ?? next) : active) === i}
              ended={finish}
              failed={finish}
            />
          </span>
        )
        return choose ? (
          <button
            key={id}
            onFocus={() => point(i)}
            onPointerEnter={() => point(i)}
            onClick={() => take(id)}
            aria-pressed={picked === id}
            style={{ '--i': i } as CSSProperties}
          >
            <b>{example}</b>
            {view}
          </button>
        ) : (
          view
        )
      })}
    </div>
  )
}
