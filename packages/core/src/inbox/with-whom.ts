// "Answer Maya." Which letters are hers: by the address they write to, and where there's none by her name.
import { bareName } from '../kept/thing.ts'
import type { Person } from '../memory/keeping.ts'
import { isCalled, isKin } from '../memory/who.ts'
import { Sender } from './sender.ts'
import type { Thread } from './thread.ts'
import { namesOf } from './which-letter.ts'
import { isFromSomebody, lastOf, whoIn } from './who-wrote.ts'

export type WithWhom = { addresses: readonly string[]; name?: string }
/** Nothing, when somebody has to find out who's meant. */
export function withWhom(asked: string, people: readonly Person[]): WithWhom | undefined {
  const said = asked.replace(/[’']s$/, ''),
    bare = said.replace(/^the /i, ''),
    isTheirs = isKin(bare),
    [one, ...more] = people.filter((its) => isCalled(its, isTheirs ? bare : said))
  if (more.length) return undefined
  const addresses = (one?.body.at ?? []).flatMap(({ address }) => address?.toLowerCase() ?? []),
    // "Dad" and "my landlord" are no names that stand on a letter.
    called = one ? (one.body.name ?? (isKin(one.words) ? undefined : one.words)) : isTheirs ? undefined : said,
    name = Sender.safeParse(called).data
  return name || addresses.length ? { addresses, ...(name && { name }) } : undefined
}

/** What they wrote, and nobody has answered. Whoever is named is meant, also when their last words didn't ask for anything. The newest first. */
export const lettersOf = (all: readonly Thread[], { addresses, name }: WithWhom) =>
  all
    .filter((thread) => {
      if (!isFromSomebody(thread) && !thread.invites) return false
      const { address } = lastOf(thread).by
      if (address && addresses.includes(address.toLowerCase())) return true
      return name !== undefined && namesOf(whoIn(thread)).includes(bareName(name))
    })
    .toSorted((a, b) => Date.parse(lastOf(b).at) - Date.parse(lastOf(a).at))
