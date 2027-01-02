import { type Talk } from '@kakite/core/talk/talk'
import { useSyncExternalStore } from 'react'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

export const useTalk = () => {
  const engine = useEngine()
  return useStore(engine.room.here)
}

/** It's over, whoever ended it. */
export const useIsOver = (talk: Talk | undefined) =>
  useSyncExternalStore(
    talk?.listen ?? (() => () => {}),
    () => talk?.now.phase === 'over',
    () => false,
  )
export const useNow = (talk: Talk) =>
  useSyncExternalStore(
    talk.listen,
    () => talk.now,
    () => talk.now,
  )

/** The one that's going on with the people around you, wherever they look. */
export function useTalkHere() {
  const { talk } = useTalk()
  return useIsOver(talk) ? undefined : talk
}
