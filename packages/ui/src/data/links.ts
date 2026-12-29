// The links somebody gave out to something signed.
import { Fault } from '@kakite/core/faults'
import type { Shared, ToShare } from '@kakite/core/shared'
import { queryOptions, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { ask } from './ask.ts'
import { useMe } from './me.ts'
import { myself } from './signing.ts'

const ADDRESS = '/api/shared'
const sharedOf = (person: string | undefined) => queryOptions({ queryKey: ['shared', person], queryFn: async () => (await ask<{ shared: Shared[] }>(ADDRESS)).shared })

/** A guest has none: a link says who it's from. */
export function useShared() {
  const person = useMe().data?.person, isKnown = Boolean(person && !person.guest)
  return useQuery({ ...sharedOf(person?.id), enabled: isKnown }).data ?? []
}

async function toShared(client: QueryClient, asked: ToShare) {
  const as = await myself(client), { shared } = await ask<{ shared: Shared[] }>(ADDRESS, { method: 'POST', as, body: asked })
  client.setQueryData(sharedOf(as).queryKey, shared)
  return shared
}
/** Asked twice under the same name, it's one link. */
export async function giveLink(client: QueryClient, link: { id: string; words: string; of?: string }) {
  const made = (await toShared(client, { do: 'give', ...link })).find(({ id }) => id === link.id)
  if (!made) throw new Fault('broke')
  return made
}
export function useTakeBack() {
  const client = useQueryClient()
  return (id: string) => toShared(client, { do: 'take back', id })
}
