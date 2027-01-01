// "Tell me when the landlord writes." Looks for exactly that person, in the accounts that may always be read, and only while one of their devices is there: nobody could be told before. Whoever comes back after days is looked for within a minute.
// Why no app calls us by itself: context/research/letters-that-wait.md, "Being told that somebody wrote".
import {
  cameIn,
  isLookedFor,
  isOld,
  lookedForIn,
  looksEvery,
  lookoutOf,
  type Account,
  type Came,
  type Seen,
} from '@kakite/core/kept/lookout'
import type { Body } from '@kakite/core/kept/thing'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { connectedOf, type Connected } from '../apps/connected.ts'
import { lookInto } from '../apps/look-into.ts'
import { db } from '../db/index.ts'
import { things } from '../db/schema.ts'
import { keepBody, thingIn, type ThingRow } from '../kept/from-here.ts'
import { inTurn } from '../kept/jobs.ts'
import { READERS } from './read.ts'
import { each } from './reader.ts'

const MOST_AT_ONCE = 500
/** When each account was looked into. One program does this, and after a new start it's looked once more, so it's written down nowhere. */
type Looked = Map<string, number>
const LOOKED: Looked = new Map()

/** `here`: everybody with a device that can hear of it. */
export async function lookOut(here: Iterable<string>, { now = Date.now(), looked = LOOKED } = {}) {
  const owners = [...here]
  if (!owners.length) return
  const rows = await db()
    .select()
    .from(things)
    .where(
      and(
        eq(things.kind, 'lookout'),
        eq(things.gone, false),
        inArray(things.owner, owners),
        sql`(${things.body} -> 'came' is null or ${things.body} ? 'every')`,
      ),
    )
    .limit(MOST_AT_ONCE)
  // One app that doesn't answer keeps nobody else waiting. It's asked again the next time.
  await each([...Map.groupBy(rows, ({ owner }) => owner)], ([owner, its]) => lookFor(owner, its, now, looked)).catch(
    () => {},
  )
}

/** Their clock can be wrong. It can't have been after it came to us. */
const sinceOf = (row: ThingRow) => Math.min(Date.parse(lookoutOf(row).since), row.changedAt.getTime())
type Wanted = { row: ThingRow; seen: Seen; since: number }

async function lookFor(owner: string, rows: ThingRow[], now: number, looked: Looked) {
  const over = rows.filter((row) => isOld(sinceOf(row), now)),
    accounts = (await connectedOf(owner)).filter(
      ({ app, works, isOwn, may }) => READERS[app] && works && !isOwn && may.reads === 'always',
    ),
    wanted = await whomOf(rows, accounts)
  for (const { id } of over)
    await inTurn(owner, async (turn) => {
      const row = await thingIn(turn, 'lookout', id)
      if (row) await keepBody(turn, row, { gone: true })
    })
  for (const account of accounts) {
    const its = wanted.filter(({ seen, since }) => seen.at === account.id && !isOld(since, now)),
      often = Math.min(...its.map(({ since }) => looksEvery(since, now)))
    if (!its.length || now - (looked.get(account.id) ?? 0) < often) continue
    looked.set(account.id, now)
    await lookIn(owner, account, its).catch(() => {})
  }
}

/** Where each of them is looked for. */
async function whomOf(rows: ThingRow[], accounts: Connected[]): Promise<Wanted[]> {
  const ids = rows.flatMap((row) => lookoutOf(row).who ?? []),
    people = ids.length
      ? await db()
          .select({ id: things.id, body: things.body })
          .from(things)
          .where(and(inArray(things.id, ids), eq(things.kind, 'person'), eq(things.gone, false)))
      : [],
    all: Account[] = accounts.map(({ id, app, label }) => ({ id, app, label }))
  return rows.flatMap((row) => {
    const its = lookoutOf(row),
      person = people.find(({ id }) => id === its.who)
    return lookedForIn(its, person && { body: person.body as Body<'person'> }, all).map((seen) => ({
      row,
      seen,
      since: sinceOf(row),
    }))
  })
}

async function lookIn(owner: string, { id, app }: Connected, wanted: Wanted[]) {
  const { one, run, still } = await lookInto(owner, id, Object.keys(READERS)),
    { threads } = await READERS[app]!.since(
      wanted.map(({ seen }) => seen),
      Math.min(...wanted.map(({ since }) => since)),
      run,
      one.as.who,
    )
  if (!threads.length) return
  await still()
  const there = threads.map((thread) => ({ ...thread, at: id, app }))
  for (const { row, seen, since } of wanted) {
    const came = cameIn(there, seen, since)
    if (came) await wrote(owner, row.id, came)
  }
}

/** Only which message it was is kept. Somebody else can have been quicker, or they've taken it away this very moment. */
const wrote = (owner: string, id: string, came: Came) =>
  inTurn(owner, async (turn) => {
    const row = await thingIn(turn, 'lookout', id),
      its = row && lookoutOf(row)
    if (!row || !its || !isLookedFor(its) || (its.came && its.came.when >= came.when)) return
    await keepBody(turn, row, { body: { ...its, came } })
  })
