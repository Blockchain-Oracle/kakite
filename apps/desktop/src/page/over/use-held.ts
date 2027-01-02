// "This" on their screen: the words they selected are marked as long as it's about them, and the pen shows that Kakite is at it.
import { LATE_MS, penFor, stillAtIt, type HeldHow } from '@kakite/core/asking/held'
import { useEffect, useState } from 'react'
import type { Selected } from '../../contract.ts'
import { mac } from '../bridge.ts'
import type { Now } from './shown.ts'

const under = (now: Now) => ('under' in now ? now.under : now.is === 'away' || now.is === 'writing' ? undefined : now)

/** What it says under their words when it takes long. */
export function useHeld(now: Now, about: Selected | undefined) {
  const hangs = under(now),
    asks = hangs?.is === 'line' || hangs?.is === 'says' ? hangs.marks : undefined,
    pen = about && now.is === 'writing' ? penFor(now.words, about.canChange) : undefined
  /** The line stays under what was read, as long as it's about that. */
  const [read, setRead] = useState<Selected>()
  if (pen === 'reads' && read !== about) setRead(about)
  const how: HeldHow | null =
    hangs?.is === 'versions'
      ? 'new'
      : asks
        ? 'asks'
        : (pen ?? (!about || now.is === 'away' ? null : about === read ? 'reads' : 'held'))
  useEffect(() => void mac.ask('mark', how, asks), [how, asks])

  const [late, setLate] = useState<Now>()
  useEffect(() => {
    if (!pen) return
    const timer = setTimeout(() => setLate(now), LATE_MS)
    return () => clearTimeout(timer)
  }, [pen, now])
  return pen && late === now ? stillAtIt(pen) : undefined
}
