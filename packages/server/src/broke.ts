// What broke, how often and since when. Never anybody's words, name or video: only a service and a code.
import { desc, gt, sql } from 'drizzle-orm'
import type { Service } from '@kakite/core/limits'
import { db } from './db/index.ts'
import { broke } from './db/schema.ts'
import { env } from './env.ts'

const CODE = /[^a-z0-9 _.:-]/gi,
  LONGEST_CODE = 80

export type Part = Service | 'kakite'

const PLACES_SHOWN = 6
/** A line that says where in the program it was. Somebody's own words can begin with "at " too, so it has to end in a line and a place as well. */
const A_PLACE = /^at (?:.+ \()?(?:file:|node:|\/|[A-Z]:\\)\S*:\d+:\d+\)?$/
const codeIn = (error: unknown) => (error as { code?: unknown } | undefined)?.code
/** Never the message, not even in our own log: the database repeats what it was given in there, and that's somebody's words. */
export function kindOf(error: unknown) {
  if (!(error instanceof Error)) return { code: 'unknown', at: [] }
  return {
    code: [error.name, codeIn(error), codeIn(error.cause)].filter(Boolean).join(' '),
    at: (error.stack ?? '')
      .replace(error.message, '')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => A_PLACE.test(line))
      .slice(0, PLACES_SHOWN),
  }
}

/** Only writes it down. The live program tells whoever runs Kakite: `tell.ts`. */
export async function itBroke(service: Part, code: string) {
  const row = { service, code: code.replace(CODE, '').slice(0, LONGEST_CODE) || 'unknown', release: env.release }
  await db()
    .insert(broke)
    .values(row)
    .onConflictDoUpdate({
      target: [broke.service, broke.code, broke.release],
      set: { times: sql`${broke.times} + 1`, last: new Date() },
    })
}

/** What was written down where it happened, with better words than whoever hears of it last would have. */
const written = new WeakSet<object>()
export const isWritten = (error: unknown) => typeof error === 'object' && error !== null && written.has(error)
export async function writeDown(service: Part, code: string, error: unknown) {
  if (typeof error === 'object' && error !== null) written.add(error)
  await itBroke(service, code)
}

export const whatBroke = (days = 7) =>
  db()
    .select()
    .from(broke)
    .where(gt(broke.last, sql`now() - ${`${days} days`}::interval`))
    .orderBy(desc(broke.last))
