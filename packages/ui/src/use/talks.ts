import { useEffect } from 'react'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'
import { useThings } from './things.ts'

export const useAfters = () => {
  const engine = useEngine()
  return useStore(engine.talks.afters)
}

/** The window was closed in the middle of a talk that's kept every time. It goes where it would have gone. */
export function useFindsLost() {
  const engine = useEngine(),
    { loading, fault } = useThings(),
    person = useMe().data?.person?.id,
    isKnown = Boolean(person) && !loading && !fault
  useEffect(() => {
    if (isKnown && person) void engine.talks.findLost(person)
  }, [engine, person, isKnown])
}
