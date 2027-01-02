// "What did Tola attach?" Which Tola: somebody in their own list first, by the addresses they write to. Nobody there is called that: then it's a name for Gmail to look for.
import type { Person } from '../memory/keeping.ts'
import { calledInside, isCalled, isKin } from '../memory/who.ts'
import type { FromWhom } from './papers.ts'
import { Sender } from './sender.ts'

/** `by`: what they're called, in the middle of a sentence. Without it, the name on the email is the one that counts. */
export type Whose = { of: FromWhom; by?: string }
/** Nothing, when somebody has to find out who's meant. */
export function whoseAre(asked: string, people: readonly Person[]): Whose | undefined {
  // "Maya's email", "Harbor Garages' letter"
  const said = asked.replace(/[’']s?$/, ''),
    bare = said.replace(/^the /i, ''),
    isTheirs = isKin(bare),
    [one, ...more] = people.filter((its) => isCalled(its, isTheirs ? bare : said))
  if (more.length) return undefined
  const addresses = [...new Set((one?.body.at ?? []).flatMap(({ address }) => address?.toLowerCase() ?? []))]
  if (one && addresses.length) return { of: { addresses }, by: calledInside(one.words) }
  // "My landlord" is no name that stands on an email. But "Maya Cole" is, when that's all there is to go by.
  const name = one ? (one.body.name ?? (isKin(one.words) ? undefined : one.words)) : isTheirs ? undefined : said,
    its = Sender.safeParse(name)
  return its.success ? { of: { name: its.data }, ...(one && { by: calledInside(one.words) }) } : undefined
}
