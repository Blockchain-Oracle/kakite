import { use, useEffect, useLayoutEffect, useState } from 'react'
import type { Desk } from '../engine/signed.ts'
import { SignsContext } from './signer.ts'
import { notYet, useNote } from './note.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

/** The turn belongs to this part of the screen. When it goes, the camera goes off, and what was signed is kept. */
export function useTurn(stays: boolean, isAnswered: boolean, desk: Desk | undefined) {
  const engine = useEngine(),
    { isSigning: isWatching } = use(SignsContext),
    tell = useNote()
  const [here] = useState(() =>
    engine.turns.here({
      page: document,
      desk,
      stays,
      isAnswered,
      isWatching,
      tell: (its) => tell('wrong' in its ? notYet(its.wrong) : its),
    }),
  )
  useLayoutEffect(() => {
    here.isFor(desk)
    return () => here.isFor(undefined)
  }, [desk, here])
  useLayoutEffect(() => here.stopSign, [here])
  useEffect(() => {
    // A mount immediately abandoned by React never asks for the camera.
    let current = true
    queueMicrotask(() => {
      if (current) here.turn.begin()
    })
    return () => {
      current = false
      here.leave()
    }
  }, [here])
  const { turn, stillHere, given } = here
  return { turn, stillHere, given, ...useStore(here.count) }
}
