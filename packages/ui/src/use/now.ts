// What goes on right now, and whose turn it is, for a part of the screen.
import type { ForCard } from '@kakite/core/now/wants'
import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import { device } from '../engine/device.ts'
import type { Stands } from '../engine/first.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

/** The one card in front, and who rings while your hands are up. */
export const useTurns = () => useStore(useEngine().first.turns)
export const useFacts = () => useStore(useEngine().first.facts)

const itsWindow = () => {
  const { over } = device()
  return over ? (over.isHere ? 'notch' : 'window') : 'page'
}
type Card = Pick<ForCard, 'id' | 'why' | 'asked' | 'app' | 'offer'>
/** It would like to be the card in front for as long as this part is there. Says how it stands. Without a card it doesn't want to. */
export function useCard(card: Card | undefined): Stands | undefined {
  const { first } = useEngine(),
    { id, why } = card ?? {},
    wants = useEffectEvent(() => card && first.want({ needs: 'card', window: itsWindow(), ...card }))
  useEffect(() => {
    if (!id) return
    const its = wants()
    return () => its?.done()
    // It's the same one until it's called something else, or wanted for something else.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [first, id, why])
  return useSyncExternalStore(
    first.turns.hear,
    () => (id ? first.stands(id) : undefined),
    () => undefined,
  )
}
