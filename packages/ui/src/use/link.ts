import { type Link } from '@kakite/core/link/host'
import { useSyncExternalStore } from 'react'
import { never, NOBODY } from '../engine/link.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

export const useLinkTalk = () => {
  const engine = useEngine()
  return useStore(engine.link.here)
}
export const useLinkNow = (link: Link | undefined) =>
  useSyncExternalStore(
    link?.listen ?? never,
    () => link?.now,
    () => undefined,
  )
/** Whoever stands at the door right now, wherever the talk is open. */
export function useKnocks(): readonly { id: string; name: string }[] {
  const engine = useEngine()
  const { its } = useStore(engine.link.here),
    now = useLinkNow(its?.link),
    told = useStore(engine.link.atDoor),
    guests = now?.guests ?? NOBODY
  return its && now?.line === 'on'
    ? guests.filter(({ stands, isThere }) => stands === 'door' && isThere)
    : (told?.guests ?? NOBODY)
}
