// The one way to a person's things. Everything asked here is asked for one owner, so nobody can see or change what isn't theirs.
import { isDeepStrictEqual } from 'node:util'
import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm'
import { Fault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { MOST_MARKS, type Change, type Kind, type News, type Thing } from '@kakite/core/things'
import { db, type Tx } from './db/index.ts'
import { people, things, used } from './db/schema.ts'

/** What Postgres tells the live line when a person has something new. */
export const NEWS_CHANNEL = 'kakite_news'
const MOST_AT_ONCE = 500

/** Holds this person's row until it's all saved. So numbers are given out one after the other, and none can show up late. */
async function hold(tx: Tx, person: string) {
  const [row] = await tx.select({ n: people.n, worked: people.worked, guest: people.isAnonymous }).from(people).where(eq(people.id, person)).for('update')
  if (!row) throw new Fault('who-is-this')
  return row
}

type Row = typeof things.$inferSelect

const newest = ({ marks, id }: Row) => marks.at(-1) ?? id

/** What one change does, now that we know what's there. Clocks have no say in it: they can be wrong. */
function whatNow({ mark, saw, gone, words, body }: Change, there: Row | undefined): 'write' | 'leave' | 'keep both' {
  if (!there) return 'write'
  if (there.marks.includes(mark)) return 'leave'
  if (saw.includes(newest(there))) return 'write'
  // It was made without knowing about a newer change. Deleted stays deleted, and a newer change is never deleted unseen.
  if (gone || there.gone) return 'leave'
  return words === there.words && isDeepStrictEqual(body, there.body) ? 'leave' : 'keep both'
}

/** Heard only once it's really saved: Postgres holds it back until then. */
export const tellDevices = (tx: Pick<Tx, 'execute'>, person: string) => tx.execute(sql`select pg_notify(${NEWS_CHANNEL}, ${person})`)

const asThing = (row: Row): Thing =>
  ({ id: row.id, mark: newest(row), kind: row.kind as Thing['kind'], words: row.words, body: row.body, n: row.n, gone: row.gone, madeAt: row.madeAt.toISOString(), changedAt: row.changedAt.toISOString() })

export function thingsOf(person: string) {
  return {
    /** Everything that changed after number `after`. */
    async since(after: number): Promise<News> {
      const rows = await db().select().from(things).where(and(eq(things.owner, person), gt(things.n, after))).orderBy(asc(things.n)).limit(MOST_AT_ONCE)
      const n = rows.at(-1)?.n ?? after
      return { person, n, more: rows.length === MOST_AT_ONCE, things: rows.map(asThing) }
    },

    /** Saves all of these or none, and says how each of them stands now. */
    async save(changes: Change[]): Promise<Thing[]> {
      return db().transaction(async (tx) => {
        const me = await hold(tx, person)
        const there = new Map((await tx.select().from(things).where(inArray(things.id, changes.flatMap(({ id, mark }) => [id, mark])))).map((row) => [row.id, row]))
        if ([...there.values()].some(({ owner }) => owner !== person)) throw new Fault('not-yours')

        // The first three are free, for anyone. After that a guest is asked who they are, and nothing they made is taken away.
        // A name to spell right or a text to keep isn't one of them: that's them helping Kakite.
        const made = new Set(changes.filter(({ id, gone, kind }) => kind === 'note' && !gone && !there.has(id)).map(({ id }) => id)).size
        if (made && me.guest && me.worked + made > FREE_BEFORE_SIGN_IN) throw new Fault('sign-in-first')

        let { n } = me
        const now = new Map<string, Row>()
        const write = async (id: string, { mark, kind, words, body, madeAt, gone }: Change) => {
          const holds = { n: ++n, changedAt: new Date(), gone, words: gone ? '' : words, body: gone ? {} : body, marks: [...(there.get(id)?.marks ?? []), mark].slice(-MOST_MARKS) }
          const [row] = await tx.insert(things).values({ id, owner: person, kind, madeAt: new Date(madeAt), ...holds }).onConflictDoUpdate({ target: things.id, set: holds, setWhere: eq(things.owner, person) }).returning()
          if (!row) throw new Fault('not-yours')
          there.set(id, row)
        }
        for (const change of changes) {
          const { id, mark } = change, does = whatNow(change, there.get(id))
          if (does === 'write') await write(id, change)
          // Changed in two places: the late one goes beside it, under its own name, so sending it again can't make a third.
          if (does === 'keep both' && !there.has(mark)) await write(mark, change)
          for (const one of [id, mark]) { const row = there.get(one); if (row) now.set(one, row) }
        }
        if (n > me.n) {
          await tx.update(people).set({ n, worked: me.worked + made }).where(eq(people.id, person))
          await tellDevices(tx, person)
        }
        return [...now.values()].map(asThing)
      })
    },
  }
}

/** More than this many names and ways together, and the oldest aren't looked at when something is written. */
export const MOST_KNOWN = 300
/** Everything of these kinds, newest first. Without `most` it's really all of them. */
export function ofKinds(person: string, kinds: Kind[], most?: number) {
  const all = db().select({ kind: things.kind, words: things.words, body: things.body }).from(things).where(and(eq(things.owner, person), eq(things.gone, false), inArray(things.kind, kinds))).orderBy(desc(things.n)).$dynamic()
  return most === undefined ? all : all.limit(most)
}

/** Somebody signed in: what they made and used as a guest comes along in one step, with new numbers in the account's own count. */
export async function moveThings(guest: string, person: string) {
  if (guest === person) return 0
  return db().transaction(async (tx) => {
    // Always locked in the same order, so two devices signing in at once can't block each other.
    const both = await tx.select({ id: people.id, n: people.n, worked: people.worked, ways: people.ways }).from(people).where(inArray(people.id, [guest, person])).orderBy(asc(people.id)).for('update')
    const [from, to] = [guest, person].map((id) => both.find((row) => row.id === id))
    if (!from || !to) throw new Fault('who-is-this')
    const theirs = await tx.select({ id: things.id }).from(things).where(eq(things.owner, guest)).orderBy(asc(things.n))
    for (const [i, { id }] of theirs.entries()) await tx.update(things).set({ owner: person, n: to.n + i + 1 }).where(eq(things.id, id))
    await tx.update(used).set({ person }).where(eq(used.person, guest))
    await tx.update(people).set({ n: to.n + theirs.length, worked: to.worked + from.worked, ways: { ...from.ways, ...to.ways } }).where(eq(people.id, person))
    // The guest ends here, in the same step. Something they still send now finds nobody, so it stays on their device and comes along next.
    await tx.delete(people).where(eq(people.id, guest))
    await tellDevices(tx, person)
    return theirs.length
  })
}
