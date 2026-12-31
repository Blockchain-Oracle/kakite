import { USUAL_WAYS } from '@kakite/core/ways'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useEffectEvent } from 'react'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

export const useMe = () => useQuery(useEngine().me.who)
export const useWays = () => useMe().data?.person?.ways ?? USUAL_WAYS
/** Goes up each time somebody leaves. For what's still on the screen about them. */
export const useLeft = () => useStore(useEngine().me.left)
/** Whoever sits here next sees nothing of what this part of the screen still knows. */
export function useWhenLeft(forget: () => void) {
  const { me } = useEngine(),
    forgets = useEffectEvent(forget)
  useEffect(() => me.whenLeft(() => forgets()), [me])
}
