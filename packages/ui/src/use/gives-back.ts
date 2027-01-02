import { useEffect, useRef } from 'react'

/** The part that had the keyboard is gone, so what opened it has it again. */
export function useGivesBack(isOpen: boolean) {
  const opener = useRef<Element>(null)
  useEffect(() => {
    if (isOpen) {
      opener.current = document.activeElement
      return
    }
    const back = opener.current
    if (document.activeElement === document.body && back instanceof HTMLElement && back.isConnected)
      back.focus({ preventScroll: true })
  }, [isOpen])
}
