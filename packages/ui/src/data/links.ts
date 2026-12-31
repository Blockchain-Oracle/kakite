// The links somebody gave out to something signed.
import { Fault } from '@kakite/core/faults'
import type { Shared, ToShare } from '@kakite/core/shared'
import { queryOptions, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { ask } from './ask.ts'
import { personNow, useMe, whileHere } from './me.ts'
import { myself } from './signing.ts'

const ADDRESS = '/api/shared'
const sharedOf = (person: string | undefined) =>
  queryOptions({
    queryKey: ['shared', person],
    queryFn: async ({ signal }) => {
      const found = await ask<{ person: string; shared: Shared[] }>(ADDRESS, { gone: signal })
      if (found.person !== person) throw new Fault('somebody-else')
      return found.shared
    },
  })

const noLinks: Shared[] = []
/** A guest has none: a link says who it's from. */
export function useShared() {
  const person = useMe().data?.person,
    isKnown = Boolean(person && !person.guest)
  return useQuery({ ...sharedOf(person?.id), enabled: isKnown }).data ?? noLinks
}

// A link may be taken back in a different window. Only a successful
// owner list can confirm that. A missing or offline response can't.
export function useWithdrawn(owner: string, id?: string) {
  const { data } = useQuery({ ...sharedOf(owner), enabled: Boolean(id), refetchOnWindowFocus: 'always' })
  return Boolean(id && data && !data.some((link) => link.id === id))
}

async function toShared(client: QueryClient, asked: ToShare, owner?: string) {
  const here = whileHere(),
    as = await myself(client),
    { queryKey } = sharedOf(as)
  if (!here() || (owner && as !== owner)) throw new Fault('somebody-else')
  const { shared } = await ask<{ shared: Shared[] }>(ADDRESS, { method: 'POST', as, body: asked })
  // A list requested before revocation must not restore the old link.
  await client.cancelQueries({ queryKey })
  if (!here() || personNow(client)?.id !== as) throw new Fault('somebody-else')
  // Two changes in different readers can arrive out of order. Update
  // only the link this press concerned, then refresh the full list.
  client.setQueryData<Shared[]>(queryKey, (previous) => {
    if (!previous) return shared
    const others = previous.filter((item) => item.id !== asked.id)
    const added = asked.do === 'give' && shared.find((item) => item.id === asked.id)
    return added ? [added, ...others] : others
  })
  void client.invalidateQueries({ queryKey })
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
  return (id: string, owner?: string) => toShared(client, { do: 'take back', id }, owner)
}
