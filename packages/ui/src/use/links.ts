// The links somebody gave out to something signed.
import { Fault } from '@kakite/core/faults'
import type { Shared, ToShare } from '@kakite/core/shared'
import { useQuery } from '@tanstack/react-query'
import { ask } from '../engine/ask.ts'
import type { Engine } from '../engine/engine.ts'
import { LINKS } from '../engine/questions.ts'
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

async function toShared(engine: Engine, asked: ToShare, owner?: string) {
  const here = engine.me.whileHere(),
    as = await engine.signing.myself(),
    { queryKey } = engine.questions.links(as)
  if (!here() || (owner && as !== owner)) throw new Fault('somebody-else')
  const { shared } = await ask<{ shared: Shared[] }>(LINKS, { method: 'POST', as, body: asked })
  // A list requested before revocation must not restore the old link.
  await engine.asks.cancelQueries({ queryKey })
  if (!here() || engine.me.person()?.id !== as) throw new Fault('somebody-else')
  // Two changes in different readers can arrive out of order. Update
  // only the link this press concerned, then refresh the full list.
  engine.asks.setQueryData<Shared[]>(queryKey, (previous) => {
    if (!previous) return shared
    const others = previous.filter((item) => item.id !== asked.id)
    const added = asked.do === 'give' && shared.find((item) => item.id === asked.id)
    return added ? [added, ...others] : others
  })
  void engine.asks.invalidateQueries({ queryKey })
  return shared
}
/** Asked twice under the same name, it's one link. */
export async function giveLink(engine: Engine, link: { id: string; words: string; of?: string }) {
  const made = (await toShared(engine, { do: 'give', ...link })).find(({ id }) => id === link.id)
  if (!made) throw new Fault('broke')
  return made
}
export function useTakeBack() {
  const engine = useEngine()
  return (id: string, owner?: string) => toShared(engine, { do: 'take back', id }, owner)
}
