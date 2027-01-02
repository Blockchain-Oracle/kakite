// Something passes by itself, but never from under their mouse, never while their hands are up, because what they sign may be the answer, never while somebody signs to them, never while they write in it, and not before they could have read it.
import { useFacts } from './now.ts'
import { useEffect, useEffectEvent, type RefObject } from 'react'

const LOOKS_AGAIN_MS = 2_000
/** Asked when it's time, and not heard from the box: one that goes away while they're in it never says that they've left. */
const writesIn = (its: Element | null | undefined) =>
  Boolean(
    its?.contains(document.activeElement) && document.activeElement?.matches('textarea, input, [contenteditable]'),
  )

/** Nobody is hurried: that's about seventy words a minute. */
const A_LETTER_MS = 150
/** Goes on whatever holds more than a line or two: `data-reads-ms={toRead(words)}`. */
export const toRead = (words: string) => words.length * A_LETTER_MS
const readsFor = (its: Element | null | undefined) =>
  Number(its?.querySelector('[data-reads-ms]')?.getAttribute('data-reads-ms') ?? 0)

export function usePasses(ms: number | undefined, then: () => void, itsRef?: RefObject<Element | null>) {
  const { hands, pointed, signing } = useFacts(),
    /** Somebody signs to them, and they can only look at one thing. */
    isHeld = pointed || hands === 'up' || Boolean(signing),
    pass = useEffectEvent(then),
    isBusy = useEffectEvent((since: number) => {
      const its = itsRef?.current,
        more = readsFor(its)
      return writesIn(its) || (more > 0 && performance.now() - since < (ms ?? 0) + more)
    })
  useEffect(() => {
    if (isHeld || ms === undefined) return
    const since = performance.now()
    let timer = setTimeout(goes, ms)
    function goes() {
      if (isBusy(since)) timer = setTimeout(goes, LOOKS_AGAIN_MS)
      else pass()
    }
    return () => clearTimeout(timer)
  }, [isHeld, ms])
  return isHeld
}
