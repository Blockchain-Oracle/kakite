import { type HandsNow } from '@kakite/core/talk/your-hands'
import { useSyncExternalStore } from 'react'
import { never, type Hands } from '../engine/hands.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

export const useHands = () => {
  const engine = useEngine()
  return useStore(engine.hands.here)
}
export const useHandsNow = (hands: Hands | undefined): HandsNow | undefined =>
  useSyncExternalStore(
    hands?.listen ?? never,
    () => hands?.now,
    () => undefined,
  )
