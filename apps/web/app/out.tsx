'use client'
// Pages outside the app: getting it, and opening it. One line at the top, one thing to do, and somebody signing beside it.
import { Hand } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import './out.css'

export const Head = ({ end }: { /** At the end of the line. */ end?: ReactNode }) => (
  <header>
    <Link href="/">
      <Hand size={23} strokeWidth={2.4} aria-hidden />
      Kakite
    </Link>
    {end}
  </header>
)
export const Out = ({
  children,
  beside,
  end,
  turned = false,
}: {
  children: ReactNode
  beside?: ReactNode
  /** At the end of the top line. */ end?: ReactNode
  /** What's beside it comes first. */ turned?: boolean
}) => (
  <div className="out" data-turned={turned ? '' : undefined}>
    <Head end={end} />
    <main>
      <section>{children}</section>
      {beside}
    </main>
  </div>
)

const SAYS = 'Tell my mom I am on my way home.'
const FIRST_AFTER_MS = 900

/** She signs, and Kakite writes it. That's all of Kakite in two seconds. It goes again when you come near. */
export function Signer() {
  const film = useRef<HTMLVideoElement>(null)
  const [is, setIs] = useState<'still' | 'signing' | 'written'>('still')
  const sign = () => {
    const it = film.current
    if (!it || !it.paused) return
    it.currentTime = 0
    it.play().then(
      () => setIs('signing'),
      () => {},
    )
  }
  const first = useEffectEvent(sign)
  useEffect(() => {
    const timer = setTimeout(() => first(), FIRST_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <button
      type="button"
      className="shows"
      data-is={is}
      onPointerEnter={sign}
      onClick={sign}
      aria-label={`Somebody signs, and Kakite writes: ${SAYS}`}
    >
      <video ref={film} muted playsInline preload="auto" poster="/signer/rest.webp" onEnded={() => setIs('written')}>
        <source src="/signer/on-my-way.mov" type='video/mp4; codecs="hvc1"' />
        <source src="/signer/on-my-way.webm" type="video/webm" />
      </video>
      <span className="writes" aria-hidden>
        <Hand size={20} strokeWidth={2.4} />
        {is === 'written' ? (
          SAYS
        ) : (
          <i>
            <s />
            <s />
            <s />
          </i>
        )}
      </span>
    </button>
  )
}
