// The one way to a person's things. Everything asked here is asked for one owner, so nobody can see or change what isn't theirs.
import { isDeepStrictEqual } from 'node:util'
import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm'
import { Fault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { MOST_MARKS, type Change, type Kind, type News, type Thing } from '@kakite/core/things'
import { db } from './db/index.ts'
import { asCard } from './cards.ts'
import { asApp } from './connected.ts'
import { cards, connected, files, jobs, people, things, used } from './db/schema.ts'
import { asFile } from './files.ts'
import { asJob } from './jobs.ts'
import { hold, tellDevices } from './turn.ts'

const MOST_AT_ONCE = 500
/** A kept talk can be a whole evening, so what goes out at once is counted in letters too. One goes always. */
const MOST_LETTERS_AT_ONCE = 4_000_000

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

const asThing = (row: Row): Thing =>
  ({ id: row.id, mark: newest(row), kind: row.kind as Thing['kind'], words: row.words, body: row.body, n: row.n, gone: row.gone, madeAt: row.madeAt.toISOString(), changedAt: row.changedAt.toISOString() })

export function thingsOf(person: string) {
  return {
    /** Everything that changed after number `after`. */
    async since(after: number): Promise<News> {
      // They share one count. So it's cut where the first of the lists was cut, or something could be missed.
      const [rows, waiting, doing, theirs, made] = await db().transaction(async (tx) => [
        await tx.select().from(things).where(and(eq(things.owner, person), gt(things.n, after))).orderBy(asc(things.n)).limit(MOST_AT_ONCE),
        await tx.select().from(cards).where(and(eq(cards.owner, person), gt(cards.n, after))).orderBy(asc(cards.n)).limit(MOST_AT_ONCE),
        await tx.select().from(jobs).where(and(eq(jobs.owner, person), gt(jobs.n, after))).orderBy(asc(jobs.n)).limit(MOST_AT_ONCE),
        await tx.select().from(connected).where(and(eq(connected.owner, person), gt(connected.n, after))).orderBy(asc(connected.n)).limit(MOST_AT_ONCE),
        await tx.select().from(files).where(and(eq(files.owner, person), gt(files.n, after))).orderBy(asc(files.n)).limit(MOST_AT_ONCE),
      ] as const, { isolationLevel: 'repeatable read', accessMode: 'read only' })
      const all = [...rows, ...waiting, ...doing, ...theirs, ...made].map(({ n }) => n).toSorted((a, b) => a - b).slice(0, MOST_AT_ONCE), fits = all.at(-1) ?? after
      let letters = 0
      const tooMuch = rows.find((row, i) => { letters += row.words.length + (row.kind === 'talk' ? JSON.stringify(row.body).length : 0); return i > 0 && letters > MOST_LETTERS_AT_ONCE }), n = tooMuch ? Math.min(fits, tooMuch.n - 1) : fits
      return { person, n, more: all.length === MOST_AT_ONCE || n < fits, things: rows.filter((row) => row.n <= n).map(asThing), cards: waiting.filter((row) => row.n <= n).map((row) => asCard(row)), jobs: doing.filter((row) => row.n <= n).map(asJob), apps: theirs.filter((row) => row.n <= n).map(asApp), files: made.filter((row) => row.n <= n).map(asFile) }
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
    // The same account in the same app twice is one too many. The key they used as a guest is given back.
    await tx.execute(sql`update ${connected} g set gone = true, stands = 'off', account = null, link = null from ${connected} t where g.owner = ${guest} and t.owner = ${person} and not g.gone and not t.gone and g.app = t.app and g.who = t.who and t.stands = 'works'`)
    const theirs = (await Promise.all([things, cards, jobs, connected, files].map(async (table) => (await tx.select({ id: table.id, n: table.n }).from(table).where(eq(table.owner, guest))).map((row) => ({ ...row, table }))))).flat().toSorted((a, b) => a.n - b.n)
    for (const [i, { id, table }] of theirs.entries()) await tx.update(table).set({ owner: person, n: to.n + i + 1 }).where(eq(table.id, id))
    await tx.update(used).set({ person }).where(eq(used.person, guest))
    await tx.update(people).set({ n: to.n + theirs.length, worked: to.worked + from.worked, ways: { ...from.ways, ...to.ways } }).where(eq(people.id, person))
    // The guest ends here, in the same step. Something they still send now finds nobody, so it stays on their device and comes along next.
    await tx.delete(people).where(eq(people.id, guest))
    await tellDevices(tx, person)
    return theirs.length
  })
}
