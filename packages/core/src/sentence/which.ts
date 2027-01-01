// Which of several is meant: which Dad, and where they write to him. A plain rule, so it's the same every time and nobody waits for an AI (rules 21, 23, 24, 73, 75).
import { bareName, type Place } from '../kept/thing.ts'
import { isMail } from '../apps/app.ts'
import { reachOf, type AppRef, type DeviceNow } from '../apps/reach.ts'
import type { Person } from '../memory/keeping.ts'
import { isNamed, isNearlyNamed, isWhollyNamed } from '../memory/who.ts'
import type { Now } from '../now/now.ts'

/** As many as somebody can look over, and point at. */
export const MOST_TO_PICK = 3

/** Nobody by that name: then it's only a name, and where they write to them is asked. `perhaps`: read almost like somebody they know. */
export type WhichOne = { is: Person } | { asks: Person[]; perhaps?: true } | undefined
export function whichOf(people: readonly Person[], said: string): WhichOne {
  const some = people.filter((one) => isNamed(one, said)),
    whole = some.length > 1 ? some.filter((one) => isWhollyNamed(one, said)) : [],
    named = whole.length ? whole : some
  if (named.length) return named.length === 1 ? { is: named[0]! } : { asks: named.slice(0, MOST_TO_PICK) }
  // A wrong guess would reach the wrong person, so a name that's only nearly theirs is asked, also when it's just one.
  const near = people.filter((one) => !one.body.quiet && isNearlyNamed(one, said))
  return near.length ? { asks: near.slice(0, MOST_TO_PICK), perhaps: true } : undefined
}

/** Which of two accounts in one app. Nobody is ever asked: the card says which, and one press changes it (rule 23). `thinks`: what the AI took it for, when it read the sentence. */
export function accountOf<T extends { id: string; label: string; uses: readonly string[] }>(
  accounts: readonly T[],
  { said, thinks, last }: { said: string; thinks?: unknown; last?: string | undefined },
): T | undefined {
  const words = ` ${bareName(said)} `,
    isIn = (what: string) => bareName(what) !== '' && words.includes(` ${bareName(what)} `)
  return (
    accounts.find(({ label }) => isIn(label)) ??
    accounts.find(({ uses }) => uses.some((one) => isIn(one.replace(/^(?:the|my) /i, '')))) ??
    accounts.find(({ label }) => label === thinks) ??
    accounts.find(({ id }) => id === last) ??
    accounts[0]
  )
}

/** An app never stands on a card without one of these. */
export type Why = 'said' | 'in front' | 'known' | 'only one'
export type WhereTo = { is: AppRef; why: Why; place?: Place } | { asks: AppRef[] }
type Around = {
  /** The apps there are for them: on this computer, connected, or ones anybody can connect. */ apps: readonly AppRef[]
  now: Pick<Now, 'front' | 'online'>
  device: DeviceNow
  /** They named it. */ said?: AppRef | undefined
  /** The chat in front of them is with this person. */ inFront?: AppRef | undefined
  /** Where somebody of that name was found, in their mail and their chats. */ found?: readonly AppRef[] | undefined
}

/** "By email" is any app of theirs that sends email. */
const isThere = ({ app, key, address }: Place, { id, name }: Pick<AppRef, 'id' | 'name'>) =>
  key === id || app === name || (isMail(id) && (app === 'Email' || (!key && Boolean(address?.includes('@')))))

/** Whose picture stands beside their face: the app they'd be written to in. `presses`: a Mac writes in any app that's on it. */
export function logoOf(at: readonly Place[] = [], apps: readonly Pick<AppRef, 'id' | 'name'>[], presses: boolean) {
  for (const place of at) {
    const its = apps.find((one) => isThere(place, one))
    if (its) return its.id
    if (presses && place.key) return place.key
  }
  return undefined
}

/** What you said, then what's in front of you, then what it knows, then the only one where they are. Otherwise it asks, once. */
export function whereTo(
  at: readonly Place[] | undefined,
  { apps, now, device, said, inFront, found = [] }: Around,
): WhereTo {
  const how = (app: AppRef) => reachOf(app, 'write', now, device).how,
    takes = (app: AppRef, why: Why): WhereTo => {
      const place = at?.find((one) => isThere(one, app))
      return { is: app, why, ...(place && { place }) }
    }
  // Also when it can't be done from here. Then the card says so, and the words can be copied.
  if (said) return takes(said, 'said')
  if (inFront) return takes(inFront, 'in front')
  // The newest first. One that only works on their Mac isn't named on the web, and stays what it is for the Mac.
  for (const place of at ?? []) {
    const app = apps.find((one) => isThere(place, one) && how(one) === 'does')
    if (app) return { is: app, why: 'known', place }
  }
  const can = found.filter((app) => how(app) === 'does')
  if (can.length === 1) return takes(can[0]!, 'only one')
  // What works at once comes before what has to be connected first.
  const ways = (can.length ? can : apps).filter((app) => how(app) === 'does'),
    later = can.length ? [] : apps.filter((app) => how(app) === 'connect')
  return { asks: [...ways, ...later].slice(0, MOST_TO_PICK) }
}
