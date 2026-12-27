import { type RefObject, useEffect, useEffectEvent, useRef } from 'react'

/** Escape closes this form, and nothing behind it. */
export function useEscape(close: () => void): RefObject<HTMLFormElement | null> {
  const form = useRef<HTMLFormElement>(null)
  const onEscape = useEffectEvent(close)
  useEffect(() => {
    const box = form.current
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onEscape()
    }
    box?.addEventListener('keydown', press)
    return () => box?.removeEventListener('keydown', press)
  }, [])
  return form
}
