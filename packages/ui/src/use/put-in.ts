// On a Mac your words can go into a box of any app: you click the one you mean, and Kakite writes them there.
import { useEffect, useState } from 'react'
import { device } from '../engine/device.ts'

/** What to say when they aren't in there. Nobody knows about `unseen`, so that one is asked. */
export const NOT_IN = {
  out: 'It didn’t go in. Press it again and click where you type, or copy your words.',
  activate: 'Kakite wasn’t in front. Press it again, and then click where you type.',
} as const

/** Only where Kakite may type. */
export function usePutsIn() {
  const [can, setCan] = useState(false)
  useEffect(() => {
    const { putInBox, types } = device()
    if (!putInBox || !types) return
    void types.now().then(setCan)
    return types.hear(setCan)
  }, [])
  return can ? async (words: string) => device().putInBox!(words).catch(() => 'unseen' as const) : undefined
}
