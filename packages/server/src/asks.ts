// How often something was asked for, whoever asks and from wherever. Signing in is counted here too.
import { eq, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from './db/index.ts'
import { asks } from './db/schema.ts'

/** Counts this one too. `window` is in seconds. */
export async function askedTooOften(key: string, { window, max }: { window: number; max: number }) {
  const now = Date.now(),
    over = sql`${asks.lastRequest} < ${now - window * 1_000}`
  const [row] = await db()
    .insert(asks)
    .values({ id: newId(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: asks.key,
      set: {
        count: sql`case when ${over} then 1 else ${asks.count} + 1 end`,
        lastRequest: sql`case when ${over} then ${now} else ${asks.lastRequest} end`,
      },
    })
    .returning({ count: asks.count })
  return Boolean(row && row.count > max)
}
/** The same without counting. */
export async function isAskedTooOften(key: string, { window, max }: { window: number; max: number }) {
  const [row] = await db().select({ count: asks.count, since: asks.lastRequest }).from(asks).where(eq(asks.key, key))
  return Boolean(row && row.count > max && row.since >= Date.now() - window * 1_000)
}
