import { languageName } from '@kakite/core/languages'
import { likelyLanguages } from '@kakite/core/talk/likely-language'
import { type Talk } from '@kakite/core/talk/talk'
import { useSyncExternalStore } from 'react'
import { useWays } from './me.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

export const useTalks = () => {
  const engine = useEngine()
  return useStore(engine.room.remembers)
}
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
/** The ones it could be, ready to press. */
export function useLikely(not: string): [string, () => void][] {
  const engine = useEngine()
  const talks = useTalks(),
    { languages } = useWays()
  return likelyLanguages({
    spoken: talks.spoken,
    reads: [...languages, ...navigator.languages],
    zone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
    not,
  }).map((one) => [languageName(one), () => engine.room.speaks(one)])
}
