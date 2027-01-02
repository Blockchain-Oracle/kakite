// Things that shouldn't vanish the moment they're over: a signer who goes a little later, a black box that lets you read the last word.
import { useEffect, useState } from 'react'

/** True for as long as it is, and this long after. */
export function useStays(is: boolean, ms: number) {
  const [stays, setStays] = useState(is)
  if (is && !stays) setStays(true)
  useEffect(() => {
    if (is || !stays) return
    const goes = setTimeout(() => setStays(false), ms)
    return () => clearTimeout(goes)
  }, [is, stays, ms])
  return is || stays
}

/** True when it begins, and only for this long. */
export function useBriefly(is: boolean, ms: number) {
  const [isOver, setIsOver] = useState(false)
  if (!is && isOver) setIsOver(false)
  useEffect(() => {
    if (!is) return
    const ends = setTimeout(() => setIsOver(true), ms)
    return () => clearTimeout(ends)
  }, [is, ms])
  return is && !isOver
}
