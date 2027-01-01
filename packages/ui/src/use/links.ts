// The links somebody gave out to something signed.
import type { Shared } from '@kakite/core/kept/shared'
import { useQuery } from '@tanstack/react-query'
import { toShared } from '../engine/links.ts'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'

const noLinks: Shared[] = []
/** A guest has none: a link says who it's from. */
export function useShared() {
  const { questions } = useEngine(),
    person = useMe().data?.person,
    isKnown = Boolean(person && !person.guest)
  return useQuery({ ...questions.links(person?.id), enabled: isKnown }).data ?? noLinks
}

// A link may be taken back in a different window. Only a successful
// owner list can confirm that. A missing or offline response can't.
export function useWithdrawn(owner: string, id?: string) {
  const { questions } = useEngine(),
    { data } = useQuery({ ...questions.links(owner), enabled: Boolean(id), refetchOnWindowFocus: 'always' })
  return Boolean(id && data && !data.some((link) => link.id === id))
}
export function useTakeBack() {
  const engine = useEngine()
  return (id: string, owner?: string) => toShared(engine, { do: 'take back', id }, owner)
}
