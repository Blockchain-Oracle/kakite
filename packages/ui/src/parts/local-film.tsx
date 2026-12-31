import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'

const loadMs = 8000
const source = (clip: string) =>
  '/first/' +
  clip +
  (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent) ? '.mov' : '.webm')

type Clip = { face: number; clip: string }
type Play = Clip & {
  segment?: { rate: number; until: number }
  play: boolean
  ended: () => void
  failed: () => void
  duration?: (seconds: number) => void
  /** For whoever has to know where the film is. */
  video?: RefObject<HTMLVideoElement | null>
}

/** Keep the still visible until the first decoded frame. Never show an idle
 * stand-in when the film itself is unavailable. */
export function Film({ face, clip, play, ended, failed, duration, segment, video: asked }: Play) {
  const own = useRef<HTMLVideoElement>(null)
  const video = asked ?? own
  const [moving, setMoving] = useState(false)
  const trouble = useEffectEvent(failed),
    done = useEffectEvent(ended)
  useEffect(() => {
    const el = video.current
    if (!el || !play) return
    let active = true,
      frame = 0
    const check = () => {
      if (!active || !segment) return
      if (el.currentTime < segment.until) {
        frame = requestAnimationFrame(check)
        return
      }
      el.pause()
      setMoving(false)
      done()
    }
    const timer = setTimeout(() => {
      if (active) trouble()
    }, loadMs)
    // A hidden tab suspends frame callbacks, but may keep advancing video.
    // A clipped lesson must never continue into the rest of the sentence.
    const interrupt = () => {
      if (!document.hidden || !active) return
      active = false
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      el.pause()
      setMoving(false)
      trouble()
    }
    if (segment) document.addEventListener('visibilitychange', interrupt)
    const start = () => {
      el.currentTime = 0
      el.playbackRate = segment?.rate ?? 1
      void el
        .play()
        .then(() => {
          if (!active) return
          clearTimeout(timer)
          if (segment) frame = requestAnimationFrame(check)
          const show = () => {
            if (active) setMoving(true)
          }
          if (el.requestVideoFrameCallback) el.requestVideoFrameCallback(show)
          else show()
        })
        .catch(() => {
          if (active) trouble()
        })
    }
    if (segment && document.hidden) interrupt()
    else start()
    return () => {
      active = false
      document.removeEventListener('visibilitychange', interrupt)
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      el.pause()
    }
  }, [play, segment, video])
  return (
    <>
      <img className={!moving || !play ? 'on' : ''} src={'/first/rest' + face + '.webp'} alt="" />
      <video
        ref={video}
        muted
        playsInline
        preload="metadata"
        src={source(clip)}
        aria-hidden="true"
        className={moving && play ? 'on' : ''}
        onLoadedMetadata={(e) => duration?.(e.currentTarget.duration)}
        onEnded={() => {
          setMoving(false)
          ended()
        }}
        onError={() => {
          if (play) failed()
        }}
      />
    </>
  )
}
