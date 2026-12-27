import { useActorRef, useSelector } from '@xstate/react'
import { useEffect, useState } from 'react'
import { readerMachine } from '@app/core/reading/reader'
import type { Line } from '@app/core/reading/sentences'
import { openShelf } from '@app/core/reading/shelf'
import type { Failure } from '@app/core/signing/contract'

export type ReaderPhase = 'empty' | 'ready' | 'waiting' | 'signing' | 'paused' | 'done' | 'stopped'
export type ReaderView = { phase: ReaderPhase; lines: Line[]; at: number; film?: string; take: number; trouble?: Failure; /** The word they pressed, and what it means. */ word?: { text: string; meaning?: string; trouble?: Failure } }

/** Someone who signs whatever she's given, sentence by sentence. `base` is our server's address, for the Mac app. */
export function useReader(base?: string) {
  const [shelf] = useState(() => openShelf({ base }))
  const reader = useActorRef(readerMachine, { input: { shelf } })
  const now = useSelector(reader, (snapshot) => snapshot)
  const { lines, at, film, take, trouble, word } = now.context
  const phase: ReaderPhase = typeof now.value === 'string' ? (now.value as 'empty' | 'ready') : now.value.reading

  // Leaving the page puts every film away. It may be kept and come back later, and then she waits to be asked.
  useEffect(() => {
    reader.send({ type: 'pause' })
    return () => shelf.clear()
  }, [reader, shelf])
  // Nobody is watching a hidden page, and each sentence costs something.
  useEffect(() => {
    const leave = () => {
      if (document.visibilityState === 'hidden') reader.send({ type: 'pause' })
    }
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [reader])

  const view: ReaderView = { phase, lines, at, film, take, trouble, word }
  return { view, send: reader.send }
}
