import type { Kind } from './kept/thing.ts'
import type { Ways } from './ways.ts'

/** Who's here, and which ways in there are. Nobody is `null`: nothing was made yet, so nobody was asked. */
export type Person = { id: string; guest: boolean; name: string; email: string; worked: number; ways: Ways }
export type Me = { person: Person | null; ways: { google: boolean; apple: boolean }; runs: boolean }

/** `deleted`: whoever this device asked about has deleted everything, perhaps from another one. `before`: the numbers they had before, as a guest, or as another account of theirs that's in this one now. `over`: who else has deleted everything, of those that still have something waiting on this device. */
export type MeNow = Me & { deleted?: true; before?: string[]; over?: string[] }

/** What's in another account of theirs. `endsLink`: both have a link to a talk open, and the older one ends. */
export type InOther = {
  /** To something signed for somebody, and to a talk. */ links?: number
  endsLink?: true
  kinds: Partial<Record<Kind, number>>
  files: number
  apps: number
  jobs: number
}

/** Every change says who it's for. A page that's been open for a while can be wrong about who's signed in, and the cookie isn't. */
export const FOR = 'kakite-for'
/** Whose things still wait on this device. Somebody who was signed out from another one is asked after like this. */
export const WAITS_FOR = 'kakite-waits-for'

const some = (many: number, one: string, more = `${one}s`) => (many ? [`${many} ${many === 1 ? one : more}`] : [])
/** "41 texts, 3 talks and 5 other things". Empty when there's nothing. */
export function inWords({ kinds, files, apps, jobs, links = 0 }: InOther) {
  const { note = 0, talk = 0, phrase = 0, ...others } = kinds,
    rest = Object.values(others).reduce((all, many) => all + many, jobs)
  const parts = [
      ...some(note, 'text'),
      ...some(talk, 'talk'),
      ...some(phrase, 'phrase'),
      ...some(files, 'file'),
      ...some(apps, 'app'),
      ...some(links, 'link'),
    ],
    all = [...parts, ...some(rest, parts.length ? 'other thing' : 'thing')]
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(all).replace(/, and /, ' and ')
}
