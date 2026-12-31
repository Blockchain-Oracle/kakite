// Every change to what somebody has waits for its turn here. So changes are numbered one after the other, and two devices never both have the same thing.
import { Fault } from '@kakite/core/faults'
import { eq, sql } from 'drizzle-orm'
import type { Tx } from './db/index.ts'
import { joined, people } from './db/schema.ts'

/** What Postgres tells the live line when a person has something new. */
export const NEWS_CHANNEL = 'kakite_news'
/** And when a link to a talk has ended, or is somebody else's now. */
export const TALK_CHANNEL = 'kakite_talk_over'

/** Holds this person's row until it's all saved. So numbers are given out one after the other, and none can show up late. `id`: who they are now. Something may have been begun for them before they signed in, or before two accounts of theirs became one. */
export async function hold(tx: Tx, person: string) {
  const held = async (id: string) =>
    (
      await tx
        .select({ id: people.id, n: people.n, worked: people.worked, guest: people.isAnonymous })
        .from(people)
        .where(eq(people.id, id))
        .for('update')
    )[0]
  const row =
    (await held(person)) ??
    (await (async () => {
      const [its] = await tx.select({ now: joined.now }).from(joined).where(eq(joined.person, person))
      return its && held(its.now)
    })())
  if (!row) throw new Fault('who-is-this')
  return row
}

/** The same for a look that holds nobody. */
export const nowOf = (person: string) =>
  sql<string>`coalesce((select ${joined.now} from ${joined} where ${joined.person} = ${person}), ${person}::uuid)`

/** Heard only once it's really saved: Postgres holds it back until then. */
export const tellDevices = (tx: Pick<Tx, 'execute'>, person: string) =>
  tx.execute(sql`select pg_notify(${NEWS_CHANNEL}, ${person})`)
