'use client'

import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { buttonLook, TextButton } from '@app/ui/components/button'
import { LESS_MOVEMENT, useInView, useMedia, useWatching } from '../landing/show'
import { DEMO_STEPS } from './steps'
import { CHAPTERS } from './tour-scenes'
import { TourStage } from './tour-stage'

type At = { chapter: number; scene: number; /** Counts every start, so the same chapter pressed twice begins again. */ take: number }

/** The whole product in a minute, by itself. A name goes straight to that part, and the key opens the real one. */
export function Tour() {
  const [at, setAt] = useState<At>({ chapter: 0, scene: 0, take: 0 })
  const [wants, setWants] = useState<'play' | 'stop'>()
  const [isOver, setIsOver] = useState(false)
  const isStill = useMedia(LESS_MOVEMENT)
  const isWatching = useWatching()
  const [stage, isInView] = useInView(0.4)
  const seconds = useRef(0)
  const fill = useRef<HTMLSpanElement>(null)

  const isPlaying = !isOver && (wants ?? (isStill ? 'stop' : 'play')) === 'play' && isInView && isWatching
  const chapter = CHAPTERS[at.chapter] ?? CHAPTERS[0]
  const scene = isStill && wants !== 'play' ? chapter?.still : chapter?.scenes[at.scene]?.scene

  const begin = (next: number) => {
    seconds.current = 0
    fill.current?.style.setProperty('scale', '0 1')
    setAt(({ take }) => ({ chapter: next, scene: 0, take: take + 1 }))
  }
  const pick = (next: number) => {
    setIsOver(false)
    if (!isStill) setWants('play')
    begin(next)
  }
  const onTime = useEffectEvent((passed: number) => {
    if (!chapter) return
    seconds.current += passed
    fill.current?.style.setProperty('scale', `${Math.min(1, seconds.current / chapter.seconds)} 1`)
    if (seconds.current >= chapter.seconds) return at.chapter + 1 < CHAPTERS.length ? begin(at.chapter + 1) : setIsOver(true)
    const now = chapter.scenes.findLastIndex(({ from }) => from <= seconds.current)
    if (now !== at.scene) setAt({ ...at, scene: now })
  })
  useEffect(() => {
    if (!isPlaying) return
    let last = performance.now()
    let frame = requestAnimationFrame(function tick(time) {
      onTime(Math.max(0, time - last) / 1_000)
      last = time
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [isPlaying])

  const real = DEMO_STEPS.find(({ id }) => id === chapter?.step)
  if (!chapter || !scene || !real) return null
  return (
    <section aria-label="The whole product in a minute" ref={stage}>
      <ol className="tour-names">
        {CHAPTERS.map(({ id, name }, i) => (
          <li key={id}>
            <button type="button" aria-current={i === at.chapter ? 'step' : undefined} onClick={() => pick(i)}>
              <span aria-hidden className="tour-line">
                <span ref={i === at.chapter ? fill : undefined} key={i === at.chapter ? 'now' : 'other'} style={{ scale: i < at.chapter ? '1 1' : '0 1' }} />
              </span>
              <span className="tour-name">{name}</span>
            </button>
          </li>
        ))}
      </ol>
      <h2 className="tour-title">{chapter.name}</h2>
      <TourStage key={`${chapter.id} ${at.take}`} scene={scene} isPlaying={isPlaying} />
      <div className="tour-foot">
        <p>{chapter.says}</p>
        <div className="tour-keys">
          {isOver ? (
            <TextButton onClick={() => pick(0)}>
              <RotateCcw aria-hidden className="size-4.5" /> Play it again
            </TextButton>
          ) : (
            <TextButton onClick={() => setWants(isPlaying ? 'stop' : 'play')}>
              {isPlaying ? <Pause aria-hidden className="size-4.5" /> : <Play aria-hidden className="size-4.5" />} {isPlaying ? 'Pause' : 'Play'}
            </TextButton>
          )}
          <a href={real.href} target="_blank" rel="noopener" className={buttonLook.primary}>
            {real.press} <ArrowRight aria-hidden className="size-5" />
            <span className="sr-only">Opens in a new tab</span>
          </a>
        </div>
      </div>
    </section>
  )
}
