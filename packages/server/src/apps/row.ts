// One connected app as it lies in our database, and its own door, when they added it themselves by its address.
import { CAME_BACK, permissions, type App } from '@kakite/core/apps/app'
import { Fault } from '@kakite/core/faults'
import { and, eq, isNotNull, ne, or } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { connected, givenBack } from '../db/schema.ts'
import { env } from '../env.ts'
import { inTurn, type Turn } from '../kept/jobs.ts'
import { look, SignedOut, type Keys, type Met } from '../own-app.ts'
import { seal, unseal } from '../seal.ts'

export type Row = typeof connected.$inferSelect
export type To = Partial<Omit<Row, 'id' | 'owner' | 'n'>>

export const DAY_MS = 24 * 3_600_000
/** For signing in there, also with a code by email on the way. */
export const LINK_LASTS_MS = 30 * 60_000

export const hostOf = (address: string) => new URL(address).host
/** A stranger can call itself "Gmail". So wherever its name is said, where it really is stands beside it. */
export const nameOf = ({ name, address }: Pick<Row, 'name' | 'address'>) =>
    address ? `${name.slice(0, LONGEST_OWN_NAME)} (${hostOf(address)})` : name,
  LONGEST_OWN_NAME = 40
export function asApp({
  id,
  n,
  app,
  name,
  who,
  called,
  stands,
  may,
  uses,
  address,
  does,
  trusts,
  endsAt,
  stoodAt,
  gone,
}: Row): App {
  return {
    id,
    n,
    app,
    name,
    stands,
    may: permissions(may),
    uses,
    stoodAt: stoodAt.toISOString(),
    ...(who && { who }),
    ...(called && { called }),
    ...(endsAt && { ends: endsAt.toISOString() }),
    ...(gone && { gone }),
    ...(address && {
      host: hostOf(address),
      does: does.map(({ name: its, says, print, changes, looks }) => ({
        name: its,
        says,
        print,
        ...(trusts[its] && (trusts[its] === print ? { trusted: true } : { changed: true })),
        ...(changes && { changes }),
        ...(looks && { looks }),
      })),
    }),
  }
}

export const keysOf = ({ keys, id }: Pick<Row, 'keys' | 'id'>): Keys =>
  keys ? (JSON.parse(unseal(keys, id)) as Keys) : {}
export const BACK = () => `${env.address}${CAME_BACK}`
export const doorOf = (row: Pick<Row, 'id' | 'app' | 'keys' | 'address'>) => ({
  address: row.address!,
  keys: keysOf(row),
  back: BACK(),
  save: async (its: Keys) => {
    const keys = seal(JSON.stringify(its), row.id),
      kept = await db()
        .update(connected)
        .set({ keys })
        .where(
          and(
            eq(connected.id, row.id),
            eq(connected.gone, false),
            or(ne(connected.stands, 'off'), isNotNull(connected.link)),
          ),
        )
        .returning({ id: connected.id })
    // They disconnected it while it was getting a new key. That one goes straight back.
    if (!kept.length) await db().insert(givenBack).values({ of: row.id, app: row.app, address: row.address, keys })
  },
})

/** One after the other for each of them: two at once would both get a new key, and an app may only take the newest. */
const inside = new Map<string, Promise<unknown>>()
export async function alone<T>(id: string, work: (row: Row) => Promise<T>): Promise<T> {
  const before = inside.get(id) ?? Promise.resolve()
  const mine = before
    .catch(() => {})
    .then(async () => {
      const [row] = await db()
        .select()
        .from(connected)
        .where(and(eq(connected.id, id), eq(connected.gone, false)))
      if (!row?.address) throw new SignedOut()
      return work(row)
    })
  inside.set(id, mine)
  try {
    return await mine
  } finally {
    if (inside.get(id) === mine) inside.delete(id)
  }
}

const STILL_SAYS_MS = 300_000
export const lately = new Map<string, { at: number; met: Met }>()
/** What an app they added says it can do. Asked anew every few minutes, because it can change its mind. When it did, their devices hear of it. */
export async function saysIt(id: string): Promise<Met> {
  const had = lately.get(id)
  if (had && Date.now() - had.at < STILL_SAYS_MS) return had.met
  const met = await alone(id, async (row) => {
    const now = await look(doorOf(row)),
      does = keptOf(now)
    if (JSON.stringify(does) !== JSON.stringify(row.does))
      await inTurn(row.owner, (turn) => put(turn, id, { does })).catch(() => {})
    return now
  })
  lately.set(id, { at: Date.now(), met })
  return met
}
const LONGEST_KEPT = 160
export const keptOf = ({ can }: Met): Row['does'] =>
  can.map(({ name, says, print, changes, looks }) => ({
    name,
    says: says.replaceAll(/\s+/g, ' ').slice(0, LONGEST_KEPT),
    print,
    ...(changes && { changes }),
    ...(looks && { looks }),
  }))

/** `account`: the one that broke. If they've signed in again meanwhile, it isn't that one any more. */
export async function itIsBroken(id: string, account: string | null) {
  const [row] = await db().select({ owner: connected.owner }).from(connected).where(eq(connected.id, id))
  if (row)
    await inTurn(row.owner, async (turn) => {
      const now = await oneNow(turn, id)
      if (now.stands === 'works' && now.account === account) await put(turn, id, { stands: 'broken' })
    }).catch(() => {}) // Signed in meanwhile, or gone.
}

/* ---------- what they do with one, on any device ---------- */

export const oneNow = async ({ me, tx }: Turn, id: string): Promise<Row> => {
  const [row] = await tx
    .select()
    .from(connected)
    .where(and(eq(connected.id, id), eq(connected.owner, me.id), eq(connected.gone, false)))
  if (!row) throw new Fault('not-yours')
  return row
}
export async function put({ me, tx, next }: Turn, id: string, to: To): Promise<Row> {
  const [row] = await tx
    .update(connected)
    .set({ ...to, n: next(), ...(to.stands && { stoodAt: new Date() }) })
    .where(and(eq(connected.id, id), eq(connected.owner, me.id)))
    .returning()
  if (!row) throw new Fault('not-yours')
  return row
}
