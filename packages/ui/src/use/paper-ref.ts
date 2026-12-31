// Something that belongs to the paper it was made on, and to no other one.
import { useLayoutEffect, useRef } from 'react'

export function usePaperRef<T extends { at: string }>(path: string) {
  const ref = useRef<T>(undefined)
  useLayoutEffect(() => {
    if (ref.current?.at !== path) ref.current = undefined
  }, [path])
  return ref
}
