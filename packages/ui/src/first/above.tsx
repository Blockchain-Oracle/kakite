import { createContext, use, useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Shape = 'none' | 'rest' | 'down' | 'small' | 'offer'
type Room = { inside: HTMLElement | null; be: (shape: Shape | undefined) => void }
const RoomAbove = createContext<Room | null>(null)

/** The black shape at the top. There is one for the whole visit, so it grows and shrinks and never jumps. */
export function WithShapeAbove({ children }: { children: ReactNode }) {
  const [inside, place] = useState<HTMLElement | null>(null)
  const [shape, change] = useState<Shape>('none')
  // Once it has been here it stays, small and quiet, until it's needed again.
  const be = useCallback((next: Shape | undefined) => change(next ?? 'rest'), [])
  const room = useMemo(() => ({ inside, be }), [inside, be])
  return (
    <RoomAbove value={room}>
      {children}
      <div className="above" data-is={shape}>
        <div ref={place} />
        <i className="short" aria-hidden />
      </div>
    </RoomAbove>
  )
}

/** Put this on a page to say what the shape is now, and what's in it. */
export function Above({ is, children }: { is: Shape; children?: ReactNode }) {
  const room = use(RoomAbove)
  const be = room?.be
  useLayoutEffect(() => {
    be?.(is)
    return () => be?.(undefined)
  }, [be, is])
  return room?.inside && createPortal(children, room.inside)
}
