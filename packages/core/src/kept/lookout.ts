// "Tell me when the landlord writes." What Kakite keeps an eye on for them: whom a rule can find where, how often it's looked, and when there's something to tell.
// Only which message it was is kept, and nothing of what's in it: context/research/letters-that-wait.md.
import { isMail } from '../apps/app.ts'
import { INBOXES, type Thread } from '../inbox/thread.ts'
import type { Person } from '../memory/keeping.ts'
import { nextOf, type Body, type Change } from './thing.ts'

export type Lookout = Body<'lookout'>
export type Came = NonNullable<Lookout['came']>
/** As it lies anywhere. */
type Its = { kind: string; body: Record<string, unknown> }
export const isLookout = <T extends Pick<Its, 'kind'>>(one: T): one is T & { kind: 'lookout' } => one.kind === 'lookout'
export const lookoutOf = ({ body }: Pick<Its, 'body'>) => body as Lookout

/* ---------- where somebody can be seen ---------- */

/** One of their accounts that may be looked into. `label`: what a card says it goes from. */
export type Account = { id: string; app: string; label?: string | undefined }
/** Who it has to be there: whoever writes from this address, or the other one in this chat. */
export type Whom = { address?: string | undefined; chat?: string | undefined }
export type Seen = Whom & { at: string }

const isReadable = (app: string) => (INBOXES as readonly string[]).includes(app)
/** An email from them can come into any mailbox. A chat is only in the account it's in. */
export function seenIn({ body: { at = [] } }: Pick<Person, 'body'>, accounts: readonly Account[]): Seen[] {
  const addresses = [...new Set(at.flatMap(({ address }) => address?.toLowerCase() ?? []))]
  return accounts.flatMap(({ id, app, label }): Seen[] => {
    if (!isReadable(app)) return []
    if (isMail(app)) return addresses.map((address) => ({ at: id, address }))
    const isOnly = accounts.filter((one) => one.app === app).length === 1
    return at.flatMap(({ key, chat, account }) =>
      key === app && chat && (isOnly || account === label) ? [{ at: id, chat }] : [],
    )
  })
}
/** Everywhere this one is looked for. Somebody they've forgotten meanwhile is looked for nowhere. */
export function lookedForIn(
  { whom, only }: Lookout,
  person: Pick<Person, 'body'> | undefined,
  accounts: readonly Account[],
): Seen[] {
  const all =
    whom && 'chat' in whom
      ? accounts.some(({ id }) => id === whom.at)
        ? [whom]
        : []
      : whom
        ? accounts.flatMap(({ id, app }) =>
            isReadable(app) && isMail(app) ? [{ at: id, address: whom.address.toLowerCase() }] : [],
          )
        : person
          ? seenIn(person, accounts)
          : []
  return all.filter(({ at }) => !only || only.includes(at))
}
/** Why nobody would notice. `connect`: with this app somebody could. `unknown`: somebody has to find out first where they write. Nothing, when it can be seen. */
export function cannotSee(
  person: Pick<Person, 'body'>,
  accounts: readonly Account[],
): { says: string; connect?: 'gmail' } | 'unknown' | undefined {
  if (seenIn(person, accounts).length) return undefined
  const { at = [] } = person.body,
    only = [...new Set(at.filter(({ address }) => !address).map(({ app }) => app))]
  if (at.some(({ address }) => address)) return { says: 'I can’t read your email yet.', connect: 'gmail' }
  return only[0] && !only.some((app) => isReadable(app.toLowerCase()))
    ? { says: `I can’t look into ${only[0]}. I only notice it in Gmail and Slack.` }
    : 'unknown'
}

/* ---------- looking ---------- */

const MINUTE_MS = 60_000,
  HOUR_MS = 60 * MINUTE_MS,
  DAY_MS = 24 * HOUR_MS,
  /** Somebody who just asked waits for it now. After a week it's only still not forgotten. Each look is a question to their app, and those are counted. */
  LOOKS = [
    { until: 3 * HOUR_MS, every: 5 * MINUTE_MS },
    { until: DAY_MS, every: 10 * MINUTE_MS },
    { until: 7 * DAY_MS, every: 30 * MINUTE_MS },
  ],
  RARELY_MS = 2 * HOUR_MS,
  /** Nobody waits for it any more. */ LASTS_MS = 90 * DAY_MS
export const looksEvery = (since: number, now: number) =>
  LOOKS.find(({ until }) => now - since < until)?.every ?? RARELY_MS
export const isOld = (since: number, now: number) => now - since > LASTS_MS
/** With "every time" it goes on after the first one too. */
export const isLookedFor = ({ came, every }: Lookout) => !came || every === true

/** The newest of theirs since then. What they wrote themselves, and what was there before, isn't it. */
export function cameIn(threads: readonly Thread[], { at, address, chat }: Seen, since: number): Came | undefined {
  const [newest] = threads
    .filter((thread) => thread.at === at && (!chat || thread.id === chat))
    .flatMap((thread) =>
      thread.said
        .filter(
          ({ isMine, by, at: when }) =>
            !isMine && (!address || by.address?.toLowerCase() === address) && Date.parse(when) > since,
        )
        .map(({ id, at: when }): Came => ({ at, thread: thread.id, last: id, when })),
    )
    .toSorted((a, b) => Date.parse(b.when) - Date.parse(a.when))
  return newest
}

/* ---------- telling ---------- */

/** What came and wasn't told yet. */
export const newsIn = ({ came, seen }: Lookout) => (came && came.last !== seen ? came : undefined)
/** They know. What it was for is over then, unless it's for every time. */
export const asTold = (one: Change): Change => {
  const { came, ...its } = lookoutOf(one)
  return nextOf(one, { body: { ...its, ...(came && { came, seen: came.last }) } })
}
/** A device says they know, or changed it, and hadn't heard yet that somebody wrote again. What came stays, and what they know stays. */
export const meetCame = (there: Lookout, late: Lookout): Lookout => {
  const [came] = [there.came, late.came]
      .filter((one) => one !== undefined)
      .toSorted((a, b) => Date.parse(b.when) - Date.parse(a.when)),
    seen = late.seen ?? there.seen
  return { ...late, ...(came && { came }), ...(seen && { seen }) }
}
export const asDone = (one: Change): Change => (lookoutOf(one).every ? asTold(one) : nextOf(one, { gone: true }))

/** "Your landlord" and "The seller" stand at the beginning like that, and in the middle they don't. */
const inSentence = (name: string) => name.replace(/^(?:Your|The) /, (one) => one.toLowerCase())
/** "Your landlord wrote." */
export const saysWrote = (name: string) => `${name} wrote.`
export const saysNoMore = (name: string) => `I won’t tell you when ${inSentence(name)} writes.`
export const saysWatching = (name: string, every = false) => {
  const its = inSentence(name)
  return every ? `I’ll tell you every time ${its} writes.` : `I’ll tell you when ${its} writes.`
}
