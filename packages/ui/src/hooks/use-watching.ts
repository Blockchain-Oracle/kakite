import { useState } from 'react'
import { partOf, type Said } from '@app/core/calls/said'
import type { Teller } from './use-teller'

/** Captions of something that's playing, and whoever signs a part of them. The captions go on meanwhile. */
export function useWatching(said: readonly Said[], saidNow: () => readonly Said[], teller: Teller) {
  const [part, setPart] = useState<readonly string[]>()
  /** The last of it, or from the line they pressed. */
  const signPart = (from?: string) => {
    const next = partOf(saidNow(), from)
    if (!next) return
    setPart(next.ids)
    teller.tell(next.text)
  }
  return {
    /** What she's signing now. */
    part: teller.isOn ? part : undefined,
    isNew: part === undefined,
    canSign: said.some(({ by }) => by === 'them'),
    signPart,
    stop: teller.stop,
    /** For the one key that does both. */
    turn: () => (teller.isOn ? teller.stop() : signPart()),
  }
}
export type Watching = ReturnType<typeof useWatching>
