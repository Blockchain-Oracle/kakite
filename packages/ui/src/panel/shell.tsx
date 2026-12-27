'use client'

import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useRef } from 'react'
import type { ScreenNow } from '@app/core/mac/contract'

/** How wide each thing needs to be, in points. */
export const WIDE = { tab: 108, menu: 560, strip: 520, sign: 480, answer: 760, facts: 560, check: 740, read: 780, rewrite: 860, film: 560, send: 860, call: 712 } as const
/** Waiting for a wave: a word's room either side of the camera, for as long as it takes. */
const WAIT = { beside: 46, alone: 104 }
export type Wide = keyof typeof WIDE | 'wait'

/** A housing is only so tall, and a menu bar may be hidden. The strip needs room for a name. */
const STRIP = { least: 32, tab: 10 }
/** A press that moves less than this was a press. */
const DRAG_FROM = 6

export type ShellProps = {
  screen: ScreenNow
  label: string
  /** Nothing is open: it's only the housing, with a lip to find it by. */
  isResting: boolean
  /** Something hangs under the strip. */
  isOpen: boolean
  wide: Wide
  /** On the strip, either side of the camera. */
  left?: ReactNode
  right?: ReactNode
  /** What has dropped out from under the strip. */
  children?: ReactNode
  onOver?: (isOver: boolean) => void
  onPress?: () => void
  onDrag?: (to: { x: number; y: number; isOver: boolean }) => void
  /** Something here needs the keyboard. */
  onTyping?: () => void
}

const NEEDS_KEYS = 'textarea, input:not([type="radio"], [type="checkbox"]), [contenteditable]'

/** The black shape round the camera, and what hangs from it. */
export function Shell({ screen: { housing, menuBar, spot }, label, isResting, isOpen, wide, left, right, children, onOver, onPress, onDrag, onTyping }: ShellProps) {
  const drop = useRef<HTMLDivElement>(null)
  const inside = useRef<HTMLDivElement>(null)
  const from = useRef<{ x: number; y: number; isDragging: boolean }>(undefined)
  const floats = spot !== 'top'
  const strip = isResting && !housing ? STRIP.tab : Math.max(STRIP.least, housing?.height ?? menuBar)
  const restingWidth = housing ? housing.width + 14 : WIDE.tab
  const waitingWidth = housing ? housing.width + 2 * WAIT.beside : WAIT.alone
  const width = isResting ? restingWidth : wide === 'wait' ? waitingWidth : Math.max(WIDE[wide], (housing?.width ?? 0) + 240)

  // Width first, then height: the strip is there before anything falls from it.
  useEffect(() => {
    const [box, content] = [drop.current, inside.current]
    if (!box || !content) return
    const watch = new ResizeObserver(() => box.style.setProperty('--tall', `${content.offsetHeight}px`))
    watch.observe(content)
    return () => watch.disconnect()
  }, [])

  const drag = {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || (event.target as Element).closest('button')) return
      event.currentTarget.setPointerCapture(event.pointerId)
      from.current = { x: event.screenX, y: event.screenY, isDragging: false }
    },
    onPointerMove: ({ screenX: x, screenY: y }: PointerEvent) => {
      const { current } = from
      if (!current || !onDrag) return
      current.isDragging ||= Math.hypot(x - current.x, y - current.y) > DRAG_FROM
      if (current.isDragging) onDrag({ x, y, isOver: false })
    },
    onPointerUp: ({ screenX: x, screenY: y }: PointerEvent) => {
      const { current } = from
      from.current = undefined
      if (current?.isDragging) onDrag?.({ x, y, isOver: true })
      else if (current) onPress?.()
    },
    // The system took the pointer away. Wherever the panel is by now, it settles.
    onPointerCancel: ({ screenX: x, screenY: y }: PointerEvent) => {
      if (from.current?.isDragging) onDrag?.({ x, y, isOver: true })
      from.current = undefined
    },
  }

  return (
    <section
      aria-label={label}
      data-spot={spot}
      data-floats={floats}
      data-rests={isResting}
      data-open={isOpen}
      style={{ '--wide': `${width}px`, '--housing': `${housing?.width ?? 0}px`, '--strip': `${strip + (isResting && housing ? 7 : 0)}px`, '--menu-bar': `${menuBar}px` } as CSSProperties}
      className="cam"
      onPointerEnter={() => onOver?.(true)}
      onPointerLeave={() => onOver?.(false)}
      onPointerDownCapture={(event) => {
        if ((event.target as Element).closest(NEEDS_KEYS)) onTyping?.()
      }}
    >
      <div className="cam-strip" {...drag}>
        <div className="cam-left">{left}</div>
        <div className="cam-right">{right}</div>
      </div>
      <div ref={drop} className="cam-drop" inert={!isOpen}>
        <div ref={inside} className="flow-root">
          {children}
        </div>
      </div>
      <span aria-hidden className="cam-lip" />
    </section>
  )
}
