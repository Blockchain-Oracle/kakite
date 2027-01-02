// Somebody who signs beside another app can be dragged to where nothing is behind them, and stays there the next time too.
import { useRef, useState, type CSSProperties, type PointerEvent as Pressed, type RefObject } from 'react'
import { dragThreshold } from './edge.ts'
import { useEngine } from './provider.tsx'
import { useStands } from './signs.ts'

type At = { right: number; bottom: number }

export function useDragged(itsRef: RefObject<HTMLElement | null>) {
  const engine = useEngine(),
    { inCall: kept } = useStands(),
    fromRef = useRef<At & { x: number; y: number; isMoving: boolean }>(undefined),
    [moved, setMoved] = useState<At>(),
    at = moved ?? kept
  const ends = () => {
    if (fromRef.current?.isMoving && moved) engine.signs.put({ inCall: moved })
    fromRef.current = undefined
    setMoved(undefined)
  }
  return {
    /** Nowhere else than where it stands by itself. */ isAtHome: !at,
    with: {
      style: at && ({ right: at.right, bottom: at.bottom } as CSSProperties),
      'data-moves': moved ? '' : undefined,
      onPointerDown(press: Pressed<HTMLElement>) {
        const now = itsRef.current?.getBoundingClientRect()
        if (!now || press.button || (press.target as Element).closest('button, input, .pop')) return
        press.currentTarget.setPointerCapture(press.pointerId)
        fromRef.current = {
          x: press.clientX,
          y: press.clientY,
          right: innerWidth - now.right,
          bottom: innerHeight - now.bottom,
          isMoving: false,
        }
      },
      onPointerMove(press: Pressed<HTMLElement>) {
        const from = fromRef.current,
          now = itsRef.current
        if (!from || !now) return
        const x = press.clientX - from.x,
          y = press.clientY - from.y
        if (!from.isMoving && Math.hypot(x, y) < dragThreshold) return
        from.isMoving = true
        setMoved({
          right: Math.min(Math.max(0, from.right - x), innerWidth - now.offsetWidth),
          bottom: Math.min(Math.max(0, from.bottom - y), innerHeight - now.offsetHeight),
        })
      },
      onPointerUp: ends,
      onPointerCancel: ends,
    },
  }
}
