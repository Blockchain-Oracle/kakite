// Something passes by itself, but never from under their mouse, and never while their hands are up: what they sign may be the answer.
import { useFacts } from '@kakite/ui/use/now'
import { useEffect, useEffectEvent } from 'react'

export function usePasses(ms: number | undefined, then: () => void) {
  const { hands, pointed } = useFacts(),
    isHeld = pointed || hands === 'up',
    pass = useEffectEvent(then)
  useEffect(() => {
    if (isHeld || ms === undefined) return
    const timer = setTimeout(pass, ms)
    return () => clearTimeout(timer)
  }, [isHeld, ms])
  return isHeld
}
