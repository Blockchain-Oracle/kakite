// A calendar often knows only somebody's address. Whoever they wrote to before has a name here.
import type { Who } from '../inbox/thread.ts'
import type { Body } from '../kept/thing.ts'
import type { Event } from './event.ts'

type Person = { words: string; body: Body<'person'> }
export function namedFrom(people: readonly Person[]) {
  const names = new Map(
      people.flatMap(({ words, body }) =>
        (body.at ?? []).flatMap(({ address }) => (address ? [[address.toLowerCase(), words] as const] : [])),
      ),
    ),
    of = (who: Who): Who => {
      const name = who.address && names.get(who.address)
      return name ? { ...who, name } : who
    }
  return (event: Event): Event => ({
    ...event,
    ...(event.who && { who: event.who.map(of) }),
    ...(event.from && { from: of(event.from) }),
  })
}
