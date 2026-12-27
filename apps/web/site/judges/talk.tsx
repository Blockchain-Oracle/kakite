'use client'

import { ArrowDown, ArrowUp, Expand } from 'lucide-react'
import Link from 'next/link'
import { Children, type ReactNode, useEffect, useRef, useState } from 'react'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { Mark } from '@app/ui/components/mark'

const NEXT = new Set(['ArrowDown', 'ArrowRight', 'PageDown', ' ', 'Enter'])
const BACK = new Set(['ArrowUp', 'ArrowLeft', 'PageUp'])

/** Someone presents it: a screen at a time, with the arrow keys, a clicker, or by scrolling. */
export function Talk({ children }: { children: ReactNode }) {
  const screens = Children.count(children)
  const talk = useRef<HTMLElement>(null)
  const [at, setAt] = useState(0)

  const go = (to: number) => {
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    talk.current?.children[Math.max(0, Math.min(screens - 1, to))]?.scrollIntoView({ behavior: isStill ? 'auto' : 'smooth' })
  }

  useEffect(() => {
    const box = talk.current
    if (!box) return
    const all = [...box.children]
    const seen = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) setAt(all.indexOf(target))
    }, { root: box, threshold: 0.55 })
    for (const screen of all) seen.observe(screen)
    return () => seen.disconnect()
  }, [])

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      // A link or a button that has the focus keeps its own keys.
      const isOnControl = event.target instanceof HTMLElement && event.target.closest('a, button') !== null
      if (isOnControl && (event.key === ' ' || event.key === 'Enter')) return
      const to = NEXT.has(event.key) ? at + 1 : BACK.has(event.key) ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? screens - 1 : undefined
      if (to === undefined) return
      event.preventDefault()
      go(to)
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  })

  return (
    <div className="talk" data-at={at}>
      <header className="notch notch-small">
        <div className="notch-bar">
          <Link href="/" className="notch-name">
            <Mark className="h-5 w-auto" /> {PRODUCT_NAME}
          </Link>
        </div>
      </header>
      <main ref={talk} className="talk-screens">
        {children}
      </main>
      <nav aria-label="Screens" className="talk-keys">
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Back"><ArrowUp aria-hidden /></button>
        <span aria-live="polite">{at + 1} of {screens}</span>
        <button type="button" onClick={() => go(at + 1)} disabled={at === screens - 1} aria-label="Next"><ArrowDown aria-hidden /></button>
        <button type="button" className="talk-full" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())} aria-label="Full screen"><Expand aria-hidden /></button>
      </nav>
    </div>
  )
}
