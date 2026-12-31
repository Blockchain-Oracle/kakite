// The emails for whoever runs Kakite. All of them go out from the live program, so there's one place for it. Never anybody's words, name or address in them.
import { createHash } from 'node:crypto'
import { and, asc, eq, gt, isNull, lt, or, sql } from 'drizzle-orm'
import { SERVICES, type Service } from '@kakite/core/limits'
import { db } from './db/index.ts'
import { broke, noted } from './db/schema.ts'
import { env } from './env.ts'
import { stoppedNow } from './limits.ts'

export type Letter = {
  subject: string
  words: string
  /** What it's about, when the words can change before it's known that it went: "(4 times)". */ about?: string
}
export type Post = (letter: Letter) => Promise<void>
type Transaction = Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0]

const MAILS = 'https://api.resend.com/emails',
  GOES_WITHIN_MS = 10_000
/** The same trouble is told once a day at most. */
const TELL_AGAIN_AFTER = '24 hours',
  MOST_IN_ONE = 20

/** With nobody to tell, nothing counts as told. */
export const canTell = (send: Post) => send !== post || env.runners.length > 0
/** When it did go out and only the answer was lost, the same letter again goes nowhere: they know it by its print for a day. With other words by then, they say no to it like this. */
const sameOne = (words: string) => createHash('sha256').update(words).digest('hex'),
  WENT_ALREADY = 409
export const post: Post = async ({ subject, words, about = words }) => {
  if (!env.resend || (await stoppedNow()).has('resend'))
    throw Object.assign(new Error('no emails right now'), { code: 'no emails' })
  const sent = await fetch(MAILS, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.resend}`,
      'content-type': 'application/json',
      'idempotency-key': sameOne(`${subject}\n${about}`),
    },
    body: JSON.stringify({ from: env.from, to: env.runners, subject, text: `${words}\n\n${env.address}/running` }),
    signal: AbortSignal.timeout(GOES_WITHIN_MS),
  })
  if (!sent.ok && sent.status !== WENT_ALREADY)
    throw Object.assign(new Error('the email didn’t go out'), { code: `resend ${sent.status}` })
}

/** While a new version starts, two of these programs run for a moment. Only one of them tells. */
const TELLS = 4_242
export const onlyOne = (work: (tx: Transaction) => Promise<void>) =>
  db().transaction(async (tx) => {
    const {
      rows: [got],
    } = await tx.execute<{ mine: boolean }>(sql`select pg_try_advisory_xact_lock(${TELLS}) as mine`)
    if (got?.mine) await work(tx)
  })

const nameOf = (part: string) => SERVICES[part as Service] ?? 'Kakite'
/** What broke since they last heard of it, all in one letter. It's marked as told only when that letter went out. */
export const tellTroubles = (send: Post = post) =>
  onlyOne(async (tx) => {
    if (!canTell(send)) return
    const untold = or(
      isNull(broke.toldAt),
      and(lt(broke.toldAt, sql`now() - ${TELL_AGAIN_AFTER}::interval`), gt(broke.last, broke.toldAt)),
    )
    const all = await tx.select().from(broke).where(untold).orderBy(asc(broke.since)).limit(MOST_IN_ONE)
    if (!all.length) return
    const parts = [...new Set(all.map(({ service }) => nameOf(service)))]
    await send({
      subject: `Kakite: something broke in ${parts.length > 2 ? `${parts.length} places` : parts.join(' and ')}`,
      words: all
        .map(({ service, code, times }) => `${nameOf(service)}: ${code}${times > 1 ? ` (${times} times)` : ''}`)
        .join('\n'),
      about: all
        .map(({ service, code, release, toldAt }) => [service, code, release, toldAt?.getTime()].join(' '))
        .join('\n'),
    })
    for (const { service, code, release } of all)
      await tx
        .update(broke)
        .set({ toldAt: new Date() })
        .where(and(eq(broke.service, service), eq(broke.code, code), eq(broke.release, release)))
  })

/** One small thing that whoever runs Kakite should know, and when it was so. */
export async function note(name: string, says: Record<string, unknown> = {}, tx: Pick<Transaction, 'insert'> = db()) {
  await tx
    .insert(noted)
    .values({ name, says })
    .onConflictDoUpdate({ target: noted.name, set: { says, at: new Date() } })
}
/** Somebody looked from outside: `apps/watch`. */
export const WATCH = 'watch'
/** The last copy of the database: `outside.ts`. When it's this old, a night was missed. */
export const COPY = 'copy',
  TOO_OLD_MS = 26 * 3_600_000
export const notedAs = async (name: string) => (await db().select().from(noted).where(eq(noted.name, name)))[0]
