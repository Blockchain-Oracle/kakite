'use client'

import { Pause, Play } from 'lucide-react'
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { LOOKS_PER_SECOND } from '@app/core/constants/videos'
import type { VideoWords } from '@app/core/i18n/videos'
import { type Passage, drawStrip } from '@app/core/signing/passage'
import type { Part, Video } from '@app/core/videos/store'
import { linePath } from '../signing/hand-line'
import type { Player } from './player'

const PICTURES = 14
const LINE_BOX = { width: 1_000, height: 28 } as const
/** More points than this only make the line heavier to draw. */
const MOST_POINTS = 260

export const clock = (seconds: number) => {
  const all = Math.max(0, Math.floor(seconds))
  const [hours, minutes, rest] = [Math.floor(all / 3_600), Math.floor(all / 60) % 60, String(all % 60).padStart(2, '0')]
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}

/** The line two hands drew, thinned to its peaks. */
export function handPath(hands: readonly number[], box: { width: number; height: number }) {
  const many = Math.min(MOST_POINTS, hands.length)
  const peak = Math.max(60, ...hands.slice(0, 20_000))
  const heights = Array.from({ length: many }, (_, i) => Math.max(...hands.slice(Math.floor((i * hands.length) / many), Math.floor(((i + 1) * hands.length) / many))) / peak)
  return linePath(heights, box, 2)
}

const share = (seconds: number, of: number) => `${Math.min(100, (seconds / of) * 100)}%`

const placeOf = (from: number, to: number, of: number) => ({ left: share(from, of), width: share(Math.min(to, of) - from, of) })

type FilmStripProps = {
  film: Blob
  video: Video
  player: Player
  /** The caption on the picture this moment. */
  nowId?: string
  words: VideoWords
  /** While they pick a part, the strip has a handle at each end. */
  picking?: { range: Passage; onMove: (end: keyof Passage, at: number) => void }
}

/** The whole film at a glance: its pictures, where the signing is, and under it each caption for as long as it shows. What isn't read yet stands in its place. Press anywhere to go there. */
export function FilmStrip({ film, video, player, nowId, words, picking }: FilmStripProps) {
  const strip = useRef<HTMLDivElement>(null)
  const pictures = useRef<HTMLDivElement>(null)
  const scrub = useRef<HTMLInputElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const { seconds } = video.film
  const looked = video.hands.length / LOOKS_PER_SECOND
  const path = useMemo(() => handPath(video.hands, LINE_BOX), [video.hands])

  useEffect(() => {
    const stop = new AbortController()
    if (pictures.current) drawStrip(film, [...pictures.current.querySelectorAll('canvas')], stop.signal).catch(() => {}) // Without pictures it still works.
    return () => stop.abort()
  }, [film])

  useEffect(
    () =>
      player.listen((at) => {
        setIsPlaying(player.isPlaying())
        strip.current?.style.setProperty('--at', String(at / seconds))
        if (scrub.current && document.activeElement !== scrub.current) scrub.current.value = String(at)
      }),
    [player, seconds],
  )

  const end = (which: keyof Passage, name: string, side: string) =>
    picking && (
      <input
        type="range"
        min={0}
        max={seconds}
        step={0.1}
        value={picking.range[which]}
        aria-label={name}
        aria-valuetext={clock(picking.range[which])}
        onChange={(event) => {
          picking.onMove(which, event.target.valueAsNumber)
          player.goTo(event.target.valueAsNumber)
        }}
        className={`strip-end ${side}`}
      />
    )

  return (
    <div className="film-row">
      <button type="button" onClick={player.toggle} aria-label={isPlaying ? words.film.pause : words.film.play} title={isPlaying ? words.film.pause : words.film.play} className="film-play">
        {isPlaying ? <Pause aria-hidden fill="currentColor" /> : <Play aria-hidden fill="currentColor" />}
      </button>
      <div className={picking ? 'relative px-6' : ''}>
        <div ref={strip} className="film-strip" style={{ '--at': 0 } as CSSProperties}>
          <div ref={pictures} className="film-pictures" style={picking && { borderRadius: 0 }}>
            {Array.from({ length: PICTURES }, (_, i) => (
              <canvas key={i} width={96} height={72} aria-hidden />
            ))}
            {picking && (
              <>
                <span aria-hidden className="absolute inset-y-0 left-0 bg-white/72" style={{ width: share(picking.range.from, seconds) }} />
                <span aria-hidden className="absolute inset-y-0 right-0 bg-white/72" style={{ width: share(seconds - picking.range.to, seconds) }} />
              </>
            )}
          </div>
          {!picking && (
            <>
              <svg viewBox={`0 0 ${LINE_BOX.width} ${LINE_BOX.height}`} preserveAspectRatio="none" aria-hidden className="film-line" style={{ width: share(looked, seconds) }}>
                <path d={path} fill="none" stroke="var(--color-stroke)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
              <div aria-hidden className="film-parts">
                {video.parts.map(({ id, from, to, state }: Part) => state !== 'read' && <span key={id} data-state={state} style={placeOf(from, to, seconds)} />)}
                {video.lines.map(({ id, from, to }) => (
                  <span key={id} data-state="read" data-now={id === nowId} style={placeOf(from, to, seconds)} />
                ))}
              </div>
              <input ref={scrub} type="range" min={0} max={seconds} step={0.05} defaultValue={0} aria-label={words.film.where} onChange={(event) => player.goTo(event.target.valueAsNumber)} className="film-scrub" />
            </>
          )}
          <span aria-hidden className="film-head" />
        </div>
        {picking && (
          <div className="absolute inset-0">
            {end('from', words.pick.from, 'left-0')}
            {end('to', words.pick.to, 'right-0')}
          </div>
        )}
      </div>
    </div>
  )
}
