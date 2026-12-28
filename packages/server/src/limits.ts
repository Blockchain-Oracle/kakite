// Who may use how much, and the Stop switches. Room is taken before something starts, and what wasn't used goes back.
import { and, eq, gt, lt, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { Fault } from '@kakite/core/faults'
import { LIMITS, SERVICE_OF, type Limit, type Service, type Use } from '@kakite/core/limits'
import { db, type Tx } from './db/index.ts'
import { limits, switches, used } from './db/schema.ts'

/** Somebody who vanished holds their place this long, and no longer. */
const HOLDS_WITHOUT_A_WORD = '30 seconds'
/** After this they aren't coming back, and what they didn't use goes back. */
const LOST_AFTER = '5 minutes'
const A_DAY = '24 hours'
/** Sign-Speak counts its hours over this long. */
const THE_MONTH = '30 days'

export type Asker = { id: string; guest: boolean; test?: boolean }
type Reader = Pick<Tx, 'select'>

export async function limitsNow(from: Reader = db()): Promise<Record<Limit, number>> {
  const changed = Object.fromEntries((await from.select().from(limits)).map((row) => [row.name, row.value]))
  return Object.fromEntries(Object.entries(LIMITS).map(([name, { starts }]) => [name, changed[name] ?? starts])) as Record<Limit, number>
}

export async function setLimit(name: Limit, value: number) {
  await db().insert(limits).values({ name, value }).onConflictDoUpdate({ target: limits.name, set: { value, changedAt: new Date() } })
}

export async function setStopped(service: Service, stopped: boolean) {
  await db().insert(switches).values({ service, stopped }).onConflictDoUpdate({ target: switches.service, set: { stopped, changedAt: new Date() } })
}

export async function stoppedNow(from: Reader = db()) {
  return new Set((await from.select().from(switches).where(eq(switches.stopped, true))).map((row) => row.service as Service))
}

const since = (long: string) => sql`now() - ${long}::interval`
const total = sql<number>`coalesce(sum(${used.amount}), 0)::float8`

const usedByPerson = async (tx: Reader, person: string, use: Use) =>
  (await tx.select({ total }).from(used).where(and(eq(used.person, person), eq(used.use, use), gt(used.at, since(A_DAY)))))[0]?.total ?? 0

export async function signingHours(tx: Reader = db()) {
  const rows = await tx.select({ test: used.test, total }).from(used).where(and(eq(used.use, 'signing'), gt(used.at, since(THE_MONTH)))).groupBy(used.test)
  const of = (test: boolean) => rows.find((row) => row.test === test)?.total ?? 0
  return { people: of(false), tests: of(true) }
}

/** How much one person may use in a day, right now. */
async function dayFor(tx: Reader, use: Use, guest: boolean, now: Record<Limit, number>) {
  const day = now[guest ? (`${use}-a-day-guest` as const) : (`${use}-a-day` as const)]
  if (use !== 'signing') return day
  const hours = await signingHours(tx)
  const left = now['signing-hours'] - hours.people - hours.tests
  return left < now['signing-short-at'] ? Math.min(day, now['signing-when-short']) : day
}

const oneAtATime = (tx: Tx, service: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`take ${service}`}))`)

/** An app that died never said what it used. For time that's until we last heard from it. For money nobody knows, so all of it stays counted. */
const settleLost = (tx: Tx, service: Service) =>
  tx.update(used).set({ open: false, amount: sql`case when ${used.use} = 'thinking' then ${used.amount} else least(${used.amount}, ceil(extract(epoch from ${used.seenAt} - ${used.at} + ${HOLDS_WITHOUT_A_WORD}::interval))::bigint) end` })
    .where(and(eq(used.service, service), eq(used.open, true), lt(used.seenAt, since(LOST_AFTER))))

/** Makes sure there's room, and takes it. Two people asking at once are looked at one after the other. */
export async function take({ id, guest, test = false }: Asker, use: Use, amount: number) {
  const service = SERVICE_OF[use]
  return db().transaction(async (tx) => {
    await oneAtATime(tx, service)
    await settleLost(tx, service)
    if ((await stoppedNow(tx)).has(service)) throw new Fault('stopped')
    const now = await limitsNow(tx)
    if (!test && (await usedByPerson(tx, id, use)) + amount > (await dayFor(tx, use, guest, now))) throw new Fault('your-day-used')
    if (use === 'signing') await roomForSigning(tx, now, test, amount)
    const taken = newId()
    await tx.insert(used).values({ id: taken, person: id, test, service, use, amount, open: true })
    return taken
  })
}

async function roomForSigning(tx: Tx, now: Record<Limit, number>, test: boolean, amount: number) {
  const hours = await signingHours(tx)
  if (hours.people + hours.tests + amount > now['signing-hours']) throw new Fault('hours-used')
  if (test && hours.tests + amount > now['signing-hours-tests']) throw new Fault('hours-used')
  const [live] = await tx.select({ places: sql<number>`count(*)::int` }).from(used).where(and(eq(used.service, 'sign-speak'), eq(used.open, true), gt(used.seenAt, since(HOLDS_WITHOUT_A_WORD))))
  if ((live?.places ?? 0) >= now['signing-places']) throw new Fault('places-taken')
}

const mine = (taken: string, person: string) => and(eq(used.id, taken), eq(used.person, person), eq(used.open, true))

/** "I'm still here." Without it the place is given to somebody else, and then it says no: ask for a new one. */
export async function stillHere(taken: string, person: string) {
  return db().transaction(async (tx) => {
    const [row] = await tx.select({ service: used.service }).from(used).where(mine(taken, person))
    if (!row) return false
    await oneAtATime(tx, row.service)
    return (await tx.update(used).set({ seenAt: sql`now()` }).where(and(mine(taken, person), gt(used.seenAt, since(HOLDS_WITHOUT_A_WORD)))).returning({ id: used.id })).length > 0
  })
}

/** It's over. Only what was really used stays counted. */
export const giveBack = (taken: string, person: string, amount: number, micros = 0) =>
  db().update(used).set({ open: false, amount: Math.max(0, Math.round(amount)), micros, seenAt: new Date() }).where(mine(taken, person))
