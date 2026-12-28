// The one way to a person's things. Everything asked here is asked for one owner, so nobody can see or change what isn't theirs.
import { and, asc, eq, gt, inArray, sql } from 'drizzle-orm'
import { Fault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Change, News, Thing } from '@kakite/core/things'
import { db, type Tx } from './db/index.ts'
import { people, things } from './db/schema.ts'

/** What Postgres tells the live line when a person has something new. */
export const NEWS_CHANNEL = 'kakite_news'
const MOST_AT_ONCE = 500

/** Takes the next `many` numbers in this person's count. Their row stays locked until it's all saved, so no number can show up late. */
async function nextNumbers(tx: Tx, person: string, many: number) {
  const [row] = await tx.update(people).set({ n: sql`${people.n} + ${many}` }).where(eq(people.id, person)).returning({ n: people.n, worked: people.worked, guest: people.isAnonymous })
  if (!row) throw new Fault('who-is-this')
  return { ...row, from: row.n - many }
}

/** The first three are free, for anyone. After that a guest is asked who they are, and nothing they made is taken away. */
async function countNew(tx: Tx, person: string, { guest, worked }: { guest: boolean; worked: number }, changes: Change[]) {
  const known = await tx.select({ id: things.id }).from(things).where(inArray(things.id, changes.map((change) => change.id)))
  const made = new Set(changes.filter((change) => !change.gone && !known.some((row) => row.id === change.id)).map((change) => change.id)).size
  if (!made) return
  if (guest && worked + made > FREE_BEFORE_SIGN_IN) throw new Fault('sign-in-first')
  await tx.update(people).set({ worked: worked + made }).where(eq(people.id, person))
}

/** Heard only once it's really saved: Postgres holds it back until then. */
const tellDevices = (tx: Tx, person: string) => tx.execute(sql`select pg_notify(${NEWS_CHANNEL}, ${person})`)

const asThing = ({ owner: _, madeAt, changedAt, kind, ...row }: typeof things.$inferSelect): Thing =>
  ({ ...row, kind: kind as Thing['kind'], madeAt: madeAt.toISOString(), changedAt: changedAt.toISOString() })

export function thingsOf(person: string) {
  return {
    /** Everything that changed after number `after`. */
    async since(after: number): Promise<News> {
      const rows = await db().select().from(things).where(and(eq(things.owner, person), gt(things.n, after))).orderBy(asc(things.n)).limit(MOST_AT_ONCE)
      const n = rows.at(-1)?.n ?? after
      return { person, n, more: rows.length === MOST_AT_ONCE, things: rows.map(asThing) }
    },

    /** Saves all of these or none. The same change sent twice ends up the same. */
    async save(changes: Change[]): Promise<Thing[]> {
      return db().transaction(async (tx) => {
        const count = await nextNumbers(tx, person, changes.length)
        await countNew(tx, person, count, changes)
        const saved: Thing[] = []
        for (const [i, { id, kind, words, body, madeAt, gone }] of changes.entries()) {
          const holds = { n: count.from + i + 1, changedAt: new Date(), gone, words: gone ? '' : words, body: gone ? {} : body }
          const [row] = await tx.insert(things).values({ id, owner: person, kind, madeAt: new Date(madeAt), ...holds })
            .onConflictDoUpdate({ target: things.id, set: holds, setWhere: eq(things.owner, person) }).returning()
          if (!row) throw new Fault('not-yours')
          saved.push(asThing(row))
        }
        await tellDevices(tx, person)
        return saved
      })
    },
  }
}

/** Somebody signed in: what they made as a guest comes along, in one step, with new numbers in the account's own count. */
export async function moveThings(guest: string, person: string) {
  if (guest === person) return 0
  return db().transaction(async (tx) => {
    // Always locked in the same order, so two devices signing in at once can't block each other.
    const both = await tx.select({ id: people.id, worked: people.worked }).from(people).where(sql`${people.id} in (${guest}, ${person})`).orderBy(asc(people.id)).for('update')
    const from = both.find((row) => row.id === guest)
    if (!from || both.length !== 2) throw new Fault('who-is-this')
    const mine = await tx.select({ id: things.id }).from(things).where(eq(things.owner, guest)).orderBy(asc(things.n))
    const { from: start } = await nextNumbers(tx, person, mine.length)
    for (const [i, { id }] of mine.entries()) await tx.update(things).set({ owner: person, n: start + i + 1 }).where(eq(things.id, id))
    await tx.update(people).set({ worked: sql`${people.worked} + ${from.worked}` }).where(eq(people.id, person))
    await tellDevices(tx, person)
    return mine.length
  })
}
