// What broke, how often and since when. Never anybody's words, name or video: only a service and a code.
import { and, desc, eq, gt, isNull, lt, or, sql } from 'drizzle-orm'
import type { Service } from '@kakite/core/limits'
import { db } from './db/index.ts'
import { broke } from './db/schema.ts'
import { env } from './env.ts'

/** One email for the same trouble, not a hundred. */
const TELL_AGAIN_AFTER = '24 hours'
const CODE = /[^a-z0-9 _.:-]/gi, LONGEST_CODE = 80

export type Part = Service | 'kakite'

/** Writes it down. Says true when whoever runs Kakite hasn't heard about it yet, once for each trouble. */
export async function itBroke(service: Part, code: string) {
  const row = { service, code: code.replace(CODE, '').slice(0, LONGEST_CODE) || 'unknown', release: env.release }
  await db().insert(broke).values(row).onConflictDoUpdate({ target: [broke.service, broke.code, broke.release], set: { times: sql`${broke.times} + 1`, last: new Date() } })
  const [untold] = await db().update(broke).set({ toldAt: new Date() }).where(and(eq(broke.service, row.service), eq(broke.code, row.code), eq(broke.release, row.release), or(isNull(broke.toldAt), lt(broke.toldAt, sql`now() - ${TELL_AGAIN_AFTER}::interval`)))).returning()
  return Boolean(untold)
}

export const whatBroke = (days = 7) => db().select().from(broke).where(gt(broke.last, sql`now() - ${`${days} days`}::interval`)).orderBy(desc(broke.last))
