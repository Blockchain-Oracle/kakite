'use client'

import { type ReactNode, useEffect, useRef } from 'react'
import { READER_ROOM_FILM, READER_STILL, READER_WAITS, SLOW } from '@app/core/constants/reading'

/**
 * Her feet are off the bottom of the film, so it always stands on the floor of the room. Its other edges fade out.
 * A room can ask for clear space above her with `--above`, and say how tall she may be with `--tall`.
 */
const FILM = 'absolute bottom-0 left-1/2 h-[min(100%-var(--above,0px),var(--tall,76cqw))] w-auto max-w-none -translate-x-1/2 mask-x-from-90% mask-t-from-88%'

export type SigningProps = {
  /** The sentence she's signing. The one before stays until this one moves. */
  film?: string
  /** Changes when a sentence starts over. */
  take: number
  isPlaying: boolean
  isSlow?: boolean
  label: string
  /** One short line while her hands are still, so it can stand low and leave her face clear. */
  says?: string
  onEnded: () => void
  className?: string
  children?: ReactNode
}

/** She breathes this many times and then stands still: nothing here moves for ever beside something to read. */
const BREATHS = 2

/** Whoever signs to you, standing in the page. Her films share one colour with the room, so there's never an edge to see. */
export function Signing({ film, take, isPlaying, isSlow = false, label, says, onEnded, className = '', children }: SigningProps) {
  const room = useRef<HTMLDivElement>(null)
  const shown = useRef('')
  const breaths = useRef(1)

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) room.current?.querySelector<HTMLVideoElement>('[data-waits]')?.pause()
  }, [])

  useEffect(() => {
    const now = room.current?.querySelector<HTMLVideoElement>('[data-front]')
    if (!isPlaying || !film) return now?.pause()
    const wanted = `${take} ${film}`
    if (wanted === shown.current) return void now?.play().catch(() => {})
    const next = room.current?.querySelector<HTMLVideoElement>('[data-film]:not([data-front])')
    if (!next) return
    let isStale = false
    next.src = film
    next.play().then(
      () => {
        if (isStale) return
        shown.current = wanted
        next.dataset.front = ''
        delete now?.dataset.front
      },
      () => {},
    )
    return () => {
      isStale = true
    }
  }, [film, take, isPlaying])

  useEffect(() => {
    for (const player of room.current?.querySelectorAll<HTMLVideoElement>('[data-film]') ?? []) player.defaultPlaybackRate = player.playbackRate = isSlow ? SLOW : 1
  }, [isSlow])

  return (
    <div ref={room} role="group" aria-label={label} className={`relative isolate overflow-clip rounded-panel bg-reader [container-type:size] ${className}`}>
      <video src={READER_ROOM_FILM} autoPlay muted playsInline aria-hidden className="absolute inset-0 size-full object-fill" />
      <img src={READER_STILL} alt="" className={FILM} />
      <video
        data-waits=""
        src={READER_WAITS}
        autoPlay
        muted
        playsInline
        aria-hidden
        onEnded={({ currentTarget }) => {
          if (breaths.current++ < BREATHS) void currentTarget.play().catch(() => {})
        }}
        className={FILM}
      />
      {['one', 'two'].map((player) => (
        // One fades in over the other. When she has nothing to sign she goes back to waiting, but not between two sentences.
        <video
          key={player}
          data-film=""
          muted
          playsInline
          aria-hidden
          onEnded={onEnded}
          className={`${FILM} opacity-0 transition-opacity duration-200 data-front:opacity-100 ${isPlaying ? '' : 'delay-500'}`}
        />
      ))}
      <output className={says ? 'absolute inset-x-4 bottom-4 flex justify-center' : 'sr-only'}>
        {says && <span className="flex min-h-11 animate-arrive items-center rounded-[1.375rem] bg-white px-5 py-2 text-center text-body leading-snug font-semibold text-balance shadow-float">{says}</span>}
      </output>
      {children}
    </div>
  )
}
