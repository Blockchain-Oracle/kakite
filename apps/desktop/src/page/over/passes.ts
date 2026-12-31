// Something passes by itself, but never from under their mouse, and never while their hands are up: what they sign may be the answer.
import { createContext, use, useEffect, useEffectEvent, useState } from 'react'

/** Their hands are up, or what they signed is still being read. */
export const HandsUpContext = createContext(false)

export function usePasses(ms: number | undefined, then: () => void) {
  const [isPointedAt, point] = useState(false),
    isHeld = use(HandsUpContext) || isPointedAt,
    pass = useEffectEvent(then)
  useEffect(() => {
    if (isHeld || ms === undefined) return
    const timer = setTimeout(pass, ms)
    return () => clearTimeout(timer)
  }, [isHeld, ms])
  return { isHeld, hold: { onPointerEnter: () => point(true), onPointerLeave: () => point(false) } }
}
