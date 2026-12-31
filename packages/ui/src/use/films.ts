import { useQuery } from '@tanstack/react-query'
import { isFor } from '../engine/kept/waiting.ts'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'

export function useFilms() {
  const engine = useEngine()
  const person = useMe().data?.person?.id
  return (useQuery(engine.films.question).data ?? []).filter(isFor(person))
}
