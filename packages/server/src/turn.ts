// Every change to what somebody has waits for its turn here. So changes are numbered one after the other, and two devices never both have the same thing.
import { Fault } from '@kakite/core/faults'
import { eq, sql } from 'drizzle-orm'
import type { Tx } from './db/index.ts'
import { people } from './db/schema.ts'

/** What Postgres tells the live line when a person has something new. */
export const NEWS_CHANNEL = 'kakite_news'
/** And when a talk by link has ended. */
export const TALK_CHANNEL = 'kakite_talk_over'

/** Holds this person's row until it's all saved. So numbers are given out one after the other, and none can show up late. */
export async function hold(tx: Tx, person: string) {
  const [row] = await tx.select({ n: people.n, worked: people.worked, guest: people.isAnonymous }).from(people).where(eq(people.id, person)).for('update')
  if (!row) throw new Fault('who-is-this')
  return row
}

/** Heard only once it's really saved: Postgres holds it back until then. */
export const tellDevices = (tx: Pick<Tx, 'execute'>, person: string) => tx.execute(sql`select pg_notify(${NEWS_CHANNEL}, ${person})`)
