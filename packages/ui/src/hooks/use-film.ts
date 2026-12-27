import { useEffect, useRef } from 'react'
import type { Passage } from '@app/core/signing/passage'

/** After an end is dragged it holds that picture this long, then plays what would be read. */
const HOLD_MS = 600
const wantsLess = () => matchMedia('(prefers-reduced-motion: reduce)').matches

type FilmWanted = {
  stream?: MediaStream
  clip?: Blob | string
  /** The camera is going off. Hold its last picture, or the screen goes black. */
  isHeld?: boolean
  /** Only this part plays, over and over. */
  part?: Passage & { moved: keyof Passage }
}

/** Puts a camera or a film into a player. A film's address is thrown away with it. */
export function useFilm({ stream, clip, isHeld = false, part }: FilmWanted) {
  const player = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = player.current
    if (!video) return
    const address = clip instanceof Blob ? URL.createObjectURL(clip) : clip
    video.srcObject = stream ?? null
    if (!stream && address) video.src = address
    if (stream || !wantsLess()) void video.play().catch(() => {})
    return () => {
      video.removeAttribute('src')
      if (clip instanceof Blob && address) URL.revokeObjectURL(address)
    }
  }, [stream, clip])

  useEffect(() => {
    if (isHeld) player.current?.pause()
  }, [isHeld])

  const { from, to, moved } = part ?? {}
  useEffect(() => {
    const video = player.current
    if (!video || from === undefined || to === undefined) return
    video.pause()
    video.currentTime = moved === 'to' ? Math.max(from, to - 0.05) : from
    const play = setTimeout(() => {
      video.currentTime = from
      if (!wantsLess()) void video.play().catch(() => {})
    }, HOLD_MS)
    const loop = () => {
      if (!video.paused && (video.currentTime >= to || video.currentTime < from - 0.2)) video.currentTime = from
    }
    video.addEventListener('timeupdate', loop)
    return () => {
      clearTimeout(play)
      video.removeEventListener('timeupdate', loop)
    }
  }, [from, to, moved])

  return player
}
