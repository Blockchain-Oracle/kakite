// Who may use how much, and the Stop switches. Room is taken before something starts, and what wasn't used goes back.
import { and, eq, gt, inArray, lt, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { Fault, type FaultCode } from '@kakite/core/faults'
import { LIMITS, SERVICE_OF, type Limit, type Service, type Use } from '@kakite/core/limits'
import { LAST_WORDS_S, SECONDS_AHEAD } from '@kakite/core/signing/numbers'
import { db, type Tx } from './db/index.ts'
import { limits, switches, used } from './db/schema.ts'
import { hold, nowOf } from './turn.ts'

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
  return Object.fromEntries(
    Object.entries(LIMITS).map(([name, { starts }]) => [name, changed[name] ?? starts]),
  ) as Record<Limit, number>
}

export async function setLimit(name: Limit, value: number) {
  await db()
    .insert(limits)
    .values({ name, value })
    .onConflictDoUpdate({ target: limits.name, set: { value, changedAt: new Date() } })
}

export async function setStopped(service: Service, stopped: boolean) {
  await db()
    .insert(switches)
    .values({ service, stopped })
    .onConflictDoUpdate({ target: switches.service, set: { stopped, changedAt: new Date() } })
}

export async function stoppedNow(from: Reader = db()) {
  return new Set(
    (await from.select().from(switches).where(eq(switches.stopped, true))).map((row) => row.service as Service),
  )
}

const since = (long: string) => sql`now() - ${long}::interval`
const total = sql<number>`coalesce(sum(${used.amount}), 0)::float8`

const usedByPerson = async (tx: Reader, person: string, use: Use) =>
  (
    await tx
      .select({ total })
      .from(used)
      .where(and(eq(used.person, person), eq(used.use, use), gt(used.at, since(A_DAY))))
  )[0]?.total ?? 0

/** Also of those who deleted themselves since. Otherwise a guest could do that and begin again all day. */
const usedByGuests = async (tx: Reader, use: Use) =>
  (
    await tx
      .select({ total })
      .from(used)
      .where(and(eq(used.ofGuest, true), eq(used.test, false), eq(used.use, use), gt(used.at, since(A_DAY))))
  )[0]?.total ?? 0

export async function signingHours(tx: Reader = db()) {
  const rows = await tx
    .select({ test: used.test, total })
    .from(used)
    .where(and(eq(used.use, 'signing'), gt(used.at, since(THE_MONTH))))
    .groupBy(used.test)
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

const oneAtATime = (tx: Tx, service: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`take ${service}`}))`)

/** An app that died never said what it used. For a live line that's until we last heard from it. For money, or a film, nobody knows, so all of it stays counted. */
export const uptoLastWord = sql`case when ${used.live} then least(${used.amount}, ceil(extract(epoch from ${used.seenAt} - ${used.at} + ${HOLDS_WITHOUT_A_WORD}::interval))::bigint) else ${used.amount} end`
const settleLost = (tx: Tx, service: Service) =>
  // One that somebody else is at right now isn't lost, and waiting for it could make two wait for each other.
  tx
    .update(used)
    .set({ open: false, amount: uptoLastWord })
    .where(
      inArray(
        used.id,
        tx
          .select({ id: used.id })
          .from(used)
          .where(and(eq(used.service, service), eq(used.open, true), lt(used.seenAt, since(LOST_AFTER))))
          .for('update', { skipLocked: true }),
      ),
    )

/** Half of somebody's day. What nobody asked for only happens while there's more than that left. */
export const halfADay = async (use: Use, { guest }: Asker) => {
  const now = await limitsNow()
  return Math.ceil((await dayFor(db(), use, guest, now)) / 2)
}

/** What's left for one person, and what stops them first. */
async function roomFor(
  tx: Reader,
  { id, guest, test = false }: Asker,
  use: Use,
  now: Record<Limit, number>,
): Promise<{ left: number; stops: FaultCode }> {
  const rooms: { left: number; stops: FaultCode }[] = []
  if (!test)
    rooms.push({
      left: (await dayFor(tx, use, guest, now)) - (await usedByPerson(tx, id, use)),
      stops: 'your-day-used',
    })
  // Anybody can be a guest as often as they like. So all of them together have a day too, and whoever signs in has their own.
  if (guest && !test && use !== 'signing')
    rooms.push({ left: now[`${use}-a-day-guests` as const] - (await usedByGuests(tx, use)), stops: 'sign-in-first' })
  if (use === 'signing') {
    const hours = await signingHours(tx)
    rooms.push({ left: now['signing-hours'] - hours.people - hours.tests, stops: 'hours-used' })
    if (test) rooms.push({ left: now['signing-hours-tests'] - hours.tests, stops: 'hours-used' })
  }
  return rooms.reduce((least, room) => (room.left < least.left ? room : least), {
    left: Infinity,
    stops: 'your-day-used',
  })
}

/** When enough of what was used is old enough not to count any more. */
async function moreFrom(tx: Reader, { id }: Asker, stops: FaultCode, enough: number) {
  const [who, long] = stops === 'your-day-used' ? [eq(used.person, id), A_DAY] : [undefined, THE_MONTH]
  const rows = await tx
    .select({ amount: used.amount, free: sql<string>`${used.at} + ${long}::interval` })
    .from(used)
    .where(and(who, eq(used.use, 'signing'), gt(used.at, since(long))))
    .orderBy(used.at)
  let back = 0
  return rows.find((row) => (back += row.amount) >= enough)?.free
}

/** How much of it was really theirs to take. */
export const amountOf = async (id: string) =>
  (await db().select({ amount: used.amount }).from(used).where(eq(used.id, id)))[0]?.amount ?? 0

/** What somebody can still sign, asked before they start. */
export async function signingLeft(asker: Asker, enough: number) {
  const now = await limitsNow(db())
  if ((await stoppedNow()).has('sign-speak')) throw new Fault('stopped')
  const { left, stops } = await roomFor(db(), asker, 'signing', now)
  const free = left < enough ? await moreFrom(db(), asker, stops, enough) : undefined
  return { left: Math.max(0, left), ...(free && { until: new Date(free).toISOString() }) }
}

type How = {
  /** The device's own name for it. Asked twice, it's taken once. */
  id?: string
  /** It holds one of the live places. */
  live?: boolean
  /** When there isn't room for all of it, this much will do. */
  least?: number
}

/** Makes sure there's room, and takes it. Two people asking at once are looked at one after the other. It counts for who they are now: they may have signed in, or put two accounts together, since it was begun. */
export async function take(
  from: Asker,
  use: Use,
  amount: number,
  { id = newId(), live = false, least = amount }: How = {},
) {
  const service = SERVICE_OF[use]
  return db().transaction(async (tx) => {
    // Always the person first, here and everywhere else. So no two ever wait for each other.
    const me = await hold(tx, from.id),
      asker = { ...from, id: me.id, guest: Boolean(me.guest) }
    await oneAtATime(tx, service)
    const [before] = await tx.select({ person: used.person }).from(used).where(eq(used.id, id))
    if (before) {
      if (before.person !== asker.id) throw new Fault('not-yours')
      return id
    }
    await settleLost(tx, service)
    if ((await stoppedNow(tx)).has(service)) throw new Fault('stopped')
    const now = await limitsNow(tx)
    const { left, stops } = await roomFor(tx, asker, use, now)
    if (left < least) throw new Fault(stops)
    if (live) await aPlace(tx, now)
    await tx.insert(used).values({
      id,
      person: asker.id,
      ofGuest: asker.guest,
      test: asker.test ?? false,
      service,
      use,
      amount: Math.min(amount, left),
      open: true,
      live,
    })
    return id
  })
}

async function aPlace(tx: Tx, now: Record<Limit, number>) {
  const [taken] = await tx
    .select({ places: sql<number>`count(*)::int` })
    .from(used)
    .where(
      and(
        eq(used.service, 'sign-speak'),
        eq(used.live, true),
        eq(used.open, true),
        gt(used.seenAt, since(HOLDS_WITHOUT_A_WORD)),
      ),
    )
  if ((taken?.places ?? 0) >= now['signing-places']) throw new Fault('places-taken')
}

/** Also when they've signed in since, or two accounts of theirs became one. */
const mine = (taken: string, person: string) =>
  and(eq(used.id, taken), eq(used.person, nowOf(person)), eq(used.open, true))

/**
 * "I'm still here, and I've signed this much." Keeps the place, and takes more time as it's needed, up to what's left for them.
 * Says how long they can go on. Nothing, if the place has already gone to somebody else: ask for a new one.
 */
export async function goOn(taken: string, asker: Asker, amount: number, theirs?: string) {
  return db().transaction(async (tx) => {
    const [row] = await tx.select({ service: used.service, use: used.use }).from(used).where(mine(taken, asker.id))
    if (!row) return
    await oneAtATime(tx, row.service)
    const [held] = await tx
      .select({ amount: used.amount })
      .from(used)
      .where(and(mine(taken, asker.id), gt(used.seenAt, since(HOLDS_WITHOUT_A_WORD))))
    if (!held) return
    const { left } = await roomFor(tx, asker, row.use as Use, await limitsNow(tx))
    // Their device was told that nothing is left, and it goes on all the same.
    if (amount > held.amount + Math.max(0, left) + LAST_WORDS_S) return
    const wanted = Math.ceil(amount) + SECONDS_AHEAD
    const now = Math.min(Math.max(held.amount, wanted), held.amount + Math.max(0, left))
    await tx
      .update(used)
      .set({ seenAt: sql`now()`, amount: now, ...(theirs && { theirs }) })
      .where(mine(taken, asker.id))
    return { left: Math.max(0, held.amount + Math.max(0, left) - amount) }
  })
}

/** Of a live line it's never less than what their device said before. */
const saidBefore = sql`case when ${used.live} then greatest(0, ${used.amount} - ${SECONDS_AHEAD}) else 0 end`
/** It's over. Only what was really used stays counted. */
export const giveBack = (taken: string, person: string, amount: number, micros = 0) =>
  db()
    .update(used)
    .set({
      open: false,
      amount: sql`greatest(${Math.max(0, Math.round(amount))}::bigint, ${saidBefore})`,
      micros,
      seenAt: new Date(),
    })
    .where(mine(taken, person))
