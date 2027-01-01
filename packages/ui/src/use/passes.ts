// Something passes by itself, but never from under their mouse, never while their hands are up, because what they sign may be the answer, and never while they write in it.
import { useFacts } from './now.ts'
import { useEffect, useEffectEvent, type RefObject } from 'react'

const LOOKS_AGAIN_MS = 2_000
/** Asked when it's time, and not heard from the box: one that goes away while they're in it never says that they've left. */
const writesIn = (its: Element | null | undefined) =>
  Boolean(
    its?.contains(document.activeElement) && document.activeElement?.matches('textarea, input, [contenteditable]'),
  )

export function usePasses(ms: number | undefined, then: () => void, itsRef?: RefObject<Element | null>) {
  const { hands, pointed } = useFacts(),
    isHeld = pointed || hands === 'up',
    pass = useEffectEvent(then),
    isWriting = useEffectEvent(() => writesIn(itsRef?.current))
  useEffect(() => {
    if (isHeld || ms === undefined) return
    let timer = setTimeout(goes, ms)
    function goes() {
      if (isWriting()) timer = setTimeout(goes, LOOKS_AGAIN_MS)
      else pass()
    }
    return () => clearTimeout(timer)
  }, [isHeld, ms])
  return isHeld
}
