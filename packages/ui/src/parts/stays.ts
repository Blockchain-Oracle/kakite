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
