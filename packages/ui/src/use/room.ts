import { type Talk } from '@kakite/core/talk/talk'
import { useSyncExternalStore } from 'react'
import type { Here } from '../engine/room.ts'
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

const NOBODY: Here = {}
/** With the people around you, also when it's over and they look at what's left of it. A meeting in another app isn't this. */
export function useInPerson() {
  const now = useTalk()
  return now.app ? NOBODY : now
}
/** The one that's going on with the people around you, wherever they look. */
export function useTalkHere() {
  const { talk } = useInPerson()
  return useIsOver(talk) ? undefined : talk
}
/** The one that's going on in another app. */
export function useTalkInApp() {
  const { talk, app } = useTalk(),
    isOver = useIsOver(talk)
  return talk && app && !isOver ? { talk, app } : undefined
}
