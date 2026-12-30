import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'

const openAfterMs = 250, shrinkAfterMs = 400

// Resizing is entirely visual. The same video element, input track and
// recognition turn stay mounted, including while the user works elsewhere.
export function useCameraSize(enabled: boolean) {
  const [folded, fold] = useState(false)
  const [peek, preview] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cancel = useCallback(() => clearTimeout(timer.current), [])
  const shrink = useCallback(() => { cancel(); preview(false); fold(true) }, [cancel])
  useEffect(() => {
    if (!enabled) return
    function outside(event: globalThis.PointerEvent) {
      if (!(event.target instanceof Node) || panel.current?.contains(event.target)) return
      shrink()
    }
    document.addEventListener('pointerdown', outside, true)
    return () => { document.removeEventListener('pointerdown', outside, true); cancel() }
  }, [cancel, enabled, shrink])

  const over = (event: PointerEvent, entering: boolean) => {
    cancel()
    if (!enabled || !folded || event.pointerType !== 'mouse') return
    timer.current = setTimeout(() => preview(entering), entering ? openAfterMs : shrinkAfterMs)
  }
  const small = enabled && folded && !peek
  return {
    panel, small, shrink,
    enter: (event: PointerEvent) => over(event, true),
    leave: (event: PointerEvent) => over(event, false),
    toggle: () => { cancel(); preview(false); fold(!folded) },
  }
}
