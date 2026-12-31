import { isKind } from '@kakite/core/kept/kept'
import { useQuery } from '@tanstack/react-query'
import { isFor } from '../engine/kept/waiting.ts'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'
import { useThings } from './things.ts'

/** Those that can go on by now: their words arrived, and nobody has changed or deleted them since. */
export function useWishes() {
  const engine = useEngine()
  const person = useMe().data?.person?.id,
    { things } = useThings()
  const all = useQuery(engine.wishes.question()).data ?? []
  return all.filter(isFor(person)).flatMap((one) => {
    const note = things
      .filter(isKind('note'))
      .find(({ id, words, waiting }) => id === one.id && words === one.words && !waiting)
    return note ? [{ ...one, note }] : []
  })
}
