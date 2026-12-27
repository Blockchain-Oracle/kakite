'use client'

import { useEffect, useRef } from 'react'

type SignedClipProps = { film: string; label: string; className?: string }

/** A short film of the avatar signing. Its shape is fixed so the face and hands are never cut off. It plays only while it can be seen, and stops when the page's movement is paused. */
export function SignedClip({ film, label, className = '' }: SignedClipProps) {
  const player = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = player.current
    if (!video) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    const follow = () => {
      if (visible && !still.matches && document.documentElement.dataset.motion !== 'paused') void video.play().catch(() => {})
      else video.pause()
    }
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false
      follow()
    }, { threshold: 0.4 })
    seen.observe(video)
    const paused = new MutationObserver(follow)
    paused.observe(document.documentElement, { attributeFilter: ['data-motion'] })
    still.addEventListener('change', follow)
    return () => {
      seen.disconnect()
      paused.disconnect()
      still.removeEventListener('change', follow)
    }
  }, [])

  return (
    <video
      ref={player}
      src={`${film}.mp4`}
      poster={`${film}.webp`}
      aria-label={label}
      muted
      loop
      playsInline
      preload="none"
      className={`aspect-[5/4] w-full object-cover object-bottom ${className}`}
    />
  )
}
