// The words on a card can change while somebody looks at it: another device, a second hearing, or other words they asked for. Then nothing is sent for a moment, so nobody sends what they haven't read.
import { useEffect, useState } from 'react'

/** It changed under their finger. For so long nothing is sent, so they press what they've read. */
const RESTS_MS = 1_200

/** `print`: what stands there, one card or several. `isUnread`: these words are new to them. */
export function useRestsAfter(print: string, isUnread: boolean) {
  const [saw, setSaw] = useState(print),
    [rests, setRests] = useState(false)
  if (saw !== print) {
    setSaw(print)
    setRests(isUnread)
  }
  useEffect(() => {
    if (!rests) return
    const timer = setTimeout(() => setRests(false), RESTS_MS)
    return () => clearTimeout(timer)
  }, [rests])
  return rests
}

/** The same for one card, and whether somebody has to tell them why it changed. `isFromHere`: they asked for these words on this page. */
export function useRests({ print, words }: { print: string; words: string }, isFromHere: (was: string) => boolean) {
  const [saw, setSaw] = useState({ print, isOther: false }),
    /** What they put there themselves needs no second look. */ [mine, setMine] = useState<string>(),
    rests = useRestsAfter(print, words !== mine)
  if (saw.print !== print) setSaw({ print, isOther: words !== mine && !isFromHere(saw.print) })
  return { rests, isOther: saw.isOther, setMine }
}
