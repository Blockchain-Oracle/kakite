import { useCallback, useEffect, useRef } from 'react'

/** Whether this still stands there, for something that answers a moment later. */
export function useIsStill() {
  const isThere = useRef(false)
  useEffect(() => {
    isThere.current = true
    return () => {
      isThere.current = false
    }
  }, [])
  return useCallback(() => isThere.current, [])
}
