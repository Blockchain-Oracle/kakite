// The black shape at the top of the screen. Resting, it's the camera housing. It grows out of it for what's in it, and back into it.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { Top } from '../../contract.ts'
import { mac } from '../bridge.ts'

/** Without a housing it comes from nowhere, and this much stays free at the top. */
const FREE = 12
const NARROWEST = 184

export function Lid({ top, setTop, isAway, children }: { top: Top; setTop: (top: Top) => void; isAway: boolean; children: ReactNode }) {
  const inside = useRef<HTMLDivElement>(null), [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    if (!inside.current) return
    const look = new ResizeObserver(([seen]) => { const box = seen?.borderBoxSize[0]; if (box) setSize({ width: box.inlineSize, height: box.blockSize }) })
    look.observe(inside.current)
    return () => look.disconnect()
  }, [])
  useTouch()
  // For what goes on beside it, too.
  useLayoutEffect(() => document.documentElement.style.setProperty('--aside', `${top.aside ?? 0}px`), [top.aside])
  const rest = top.width || NARROWEST
  return (
    <aside className="lid" aria-label="Kakite" data-away={isAway ? '' : undefined} onPointerDown={(down) => push(down, setTop)} style={{ '--top': `${Math.max(top.height, FREE)}px`, '--housing': `${top.width}px`, width: isAway ? rest : Math.max(size.width, rest), height: isAway ? top.height : size.height } as CSSProperties}>
      <div className="lid-clip"><div className="lid-in" ref={inside}>{children}</div></div>
    </aside>
  )
}

/** Taken anywhere that isn't a button, it goes along the edge with the mouse. */
function push({ target, currentTarget: lid, pointerId, screenX: from, button }: PointerEvent<HTMLElement>, setTop: (top: Top) => void) {
  if (button || (target as Element).closest('button, input, textarea, a')) return
  lid.setPointerCapture(pointerId)
  let by = 0
  const go = async (letGo: boolean) => setTop(await mac.ask('aside', by, letGo))
  const moved = ({ screenX }: globalThis.PointerEvent) => { if (screenX - from === by) return; by = screenX - from; void go(false) }
  const over = () => { lid.removeEventListener('pointermove', moved); if (by) void go(true) }
  lid.addEventListener('pointermove', moved)
  lid.addEventListener('lostpointercapture', over, { once: true })
}

/** Our window is much bigger than the shape. Beside the shape, the mouse belongs to the app underneath. */
function useTouch() {
  useEffect(() => {
    let on = false, at: [number, number] = [-1, -1]
    const look = () => {
      const now = Boolean(document.elementFromPoint(...at)?.closest('.lid, .beside, .rings, .signer'))
      if (now !== on) { on = now; void mac.ask('touch', now) }
    }
    const moved = ({ clientX, clientY }: MouseEvent) => { at = [clientX, clientY]; look() }
    const left = () => { at = [-1, -1]; look() }
    document.addEventListener('mousemove', moved)
    document.documentElement.addEventListener('mouseleave', left)
    // It can shrink away from under a mouse that isn't moving.
    document.addEventListener('transitionend', look)
    return () => { document.removeEventListener('mousemove', moved); document.documentElement.removeEventListener('mouseleave', left); document.removeEventListener('transitionend', look) }
  }, [])
}
