import { useLayoutEffect, type RefObject } from 'react'

const positionKey = 'kakite-camera-edge'
const middle = 0.5,
  step = 0.05
/** A hand that shakes isn't dragging. */
export const dragThreshold = 5

// Keep a fraction of the space the preview can travel. Folding it, zooming
// and resizing the window all leave the whole picture and its controls in reach.
export function useCameraEdge(shape: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    const root = shape.current
    if (!root || !enabled) return
    let position = middle
    const place = (fraction: number) => {
      position = Math.max(0, Math.min(1, fraction))
      root.style.setProperty('--camera-left', String(position * 100) + '%')
    }
    try {
      const saved = Number(localStorage.getItem(positionKey) ?? middle)
      if (Number.isFinite(saved)) place(saved)
    } catch {
      /* The default is the middle. */
    }
    const save = () => {
      try {
        localStorage.setItem(positionKey, String(position))
      } catch {
        /* Only for this visit. */
      }
    }
    const handle = (target: EventTarget | null): target is HTMLButtonElement =>
      target instanceof HTMLButtonElement &&
      target.matches('.fold-camera') &&
      Boolean(getComputedStyle(root).getPropertyValue('--camera-movable'))
    let drag: { id: number; x: number; from: number; room: number } | undefined,
      moved = false
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return
      moved = false
      if (!handle(event.target)) return
      drag = {
        id: event.pointerId,
        x: event.clientX,
        from: position,
        room: document.documentElement.clientWidth - root.offsetWidth,
      }
      event.target.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id || drag.room <= 0) return
      const distance = event.clientX - drag.x
      if (!moved && Math.abs(distance) < dragThreshold) return
      moved = true
      place(drag.from + distance / drag.room)
    }
    const end = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return
      if (event.type === 'pointercancel') place(drag.from)
      else if (moved) save()
      drag = undefined
    }
    const click = (event: MouseEvent) => {
      if (moved && event.detail && handle(event.target)) event.stopPropagation()
      moved = false
    }
    const key = (event: KeyboardEvent) => {
      if (!handle(event.target) || event.altKey || event.metaKey || event.ctrlKey) return
      if (event.key === 'Home') place(middle)
      else if (event.key === 'ArrowLeft') place(position - step)
      else if (event.key === 'ArrowRight') place(position + step)
      else return
      event.preventDefault()
      save()
    }
    const controller = new AbortController(),
      { signal } = controller
    root.addEventListener('pointerdown', down, { signal })
    root.addEventListener('pointermove', move, { signal })
    root.addEventListener('lostpointercapture', end, { signal })
    root.addEventListener('pointercancel', end, { signal })
    root.addEventListener('click', click, { capture: true, signal })
    root.addEventListener('keydown', key, { signal })
    return () => {
      controller.abort()
      root.style.removeProperty('--camera-left')
    }
  }, [enabled, shape])
}
