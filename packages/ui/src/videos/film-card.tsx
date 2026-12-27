'use client'

import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import { SIGNER } from '@app/core/constants/samples'
import { LONGEST_FILMING_S, SHOWN } from '@app/core/constants/videos'
import type { VideoWords } from '@app/core/i18n/videos'
import type { Film } from '@app/core/signing/passage'
import { type Line, lineAt } from '@app/core/videos/lines'
import { stripFor } from '@app/core/videos/save'
import type { Cutout } from '../signed/cutout'
import { Signer } from '../signed/signer'
import { clock } from './film-strip'
import type { Player } from './player'

type FilmCardProps = {
  film: Blob
  shape: Film
  player: Player
  /** What stands under the picture this moment. */
  text?: string
  /** Nothing has been read yet, so the strip says what it's for. */
  isEmpty: boolean
  /** It goes to somebody who signs, so there's no strip at all. */
  isBare?: boolean
  words: VideoWords
}

/** Exactly what they'll send: the picture, and its English on a strip below, sized as in the saved file. */
export function FilmCard({ film, shape: { wide, high }, player, text, isEmpty, isBare = false, words }: FilmCardProps) {
  const strip = isBare ? { height: 0, size: 0 } : stripFor(wide, high)

  useEffect(() => player.load(film), [film, player])

  return (
    <div className="video-room studio" data-tall={high > wide}>
      <figure className="film-card" style={{ '--wide': wide, '--high': high, '--strip': strip.height, '--size': strip.size } as CSSProperties}>
        <video ref={player.attach} aria-label={words.film.name} muted playsInline preload="auto" onClick={player.toggle} />
        {isBare ? null : isEmpty ? (
          <figcaption className="film-words font-medium! text-ink-quiet">{words.film.here}</figcaption>
        ) : (
          <figcaption lang="en" className="film-words">
            {text}
          </figcaption>
        )}
      </figure>
    </div>
  )
}

const RESTS_MS = 1_600

/** What you get, before you have anything: she signs, and the English comes in under her. */
export function ShownFilm({ words }: { words: VideoWords }) {
  const [cutout, setCutout] = useState<Cutout | null>()
  const [line, setLine] = useState<Line>(SHOWN.lines[1])

  useEffect(() => {
    if (!cutout || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const stop = new AbortController()
    const { signal } = stop
    const last = SHOWN.lines.at(-1)?.to ?? 1
    const go = async () => {
      while (!signal.aborted) {
        const answer = await cutout.play(SIGNER.film(SHOWN.id), { signal, onProgress: (part) => setLine((now) => lineAt(SHOWN.lines, part * FILM_S) ?? (part * FILM_S < last ? now : SHOWN.lines[1])) })
        if (answer === 'refused' || signal.aborted) return
        cutout.rest(SIGNER.rest)
        await new Promise((resolve) => setTimeout(resolve, RESTS_MS))
      }
    }
    void go()
    return () => stop.abort()
  }, [cutout])

  return (
    <div className="video-room studio shown-room">
      <div className="absolute inset-x-0 top-0 bottom-[24%] flex items-end justify-center">
        <Signer still={SIGNER.still} label={words.start.shows} eager onReady={setCutout} className="h-[94%] max-w-none shrink-0" />
      </div>
      <p aria-hidden lang="en" className="shown-words">
        <span key={line.id} className="animate-arrive">
          {line.text}
        </span>
      </p>
    </div>
  )
}
/** How long she takes to sign it. */
const FILM_S = 3.63

/** You, before and while you film. */
export function CameraRoom({ stream, label, children }: { stream?: MediaStream; label: string; children?: ReactNode }) {
  const show = (video: HTMLVideoElement | null) => {
    if (!video || video.srcObject === (stream ?? null)) return
    video.srcObject = stream ?? null
    void video.play().catch(() => {})
  }
  return (
    <div className="video-room camera-room studio">
      {stream && <video ref={show} aria-label={label} muted playsInline className="absolute inset-0 size-full -scale-x-100 object-contain" />}
      {children}
    </div>
  )
}

const NEARLY_S = 20
/** How long it has been, and near the end how long is left. */
export function TimeLeft({ endsAt, words }: { endsAt: number; words: VideoWords }) {
  const [left, setLeft] = useState<number>(LONGEST_FILMING_S)
  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1_000))), 250)
    return () => clearInterval(timer)
  }, [endsAt])
  return (
    <output className="absolute top-3 left-3 flex">
      <span className="flex min-h-11 items-center gap-2.5 rounded-full bg-white px-5 text-body font-semibold tabular-nums shadow-float">
        <span aria-hidden className="size-2.5 rounded-full bg-accent" />
        {left <= NEARLY_S ? words.filming.left(left) : clock(LONGEST_FILMING_S - left)}
      </span>
    </output>
  )
}
