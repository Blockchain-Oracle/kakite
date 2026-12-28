// What whoever runs Kakite sees: what works, what's used and what broke. Only counts. Never a name, a word or a video.
import { and, eq, gt, isNotNull, sql } from 'drizzle-orm'
import { LIMITS, SERVICES, type Limit, type Service } from '@kakite/core/limits'
import { whatBroke } from './broke.ts'
import { db } from './db/index.ts'
import { people, sessions, used } from './db/schema.ts'
import { limitsNow, signingHours, stoppedNow } from './limits.ts'
import { servicesNow } from './services.ts'

const DAY_S = 24 * 3_600
const LOOKS_BACK_DAYS = 7
const lately = (days: number) => sql`now() - ${`${days} days`}::interval`

async function peopleToday() {
  const [row] = await db().select({ all: sql<number>`count(distinct ${people.id})::int`, back: sql<number>`count(distinct ${people.id}) filter (where ${people.createdAt} < now() - interval '1 day')::int` })
    .from(sessions).innerJoin(people, eq(people.id, sessions.userId)).where(gt(sessions.updatedAt, lately(1)))
  return row ?? { all: 0, back: 0 }
}

async function microsToday() {
  const [row] = await db().select({ micros: sql<number>`coalesce(sum(${used.micros}), 0)::float8` }).from(used).where(gt(used.at, lately(1)))
  return row?.micros ?? 0
}

/** At the speed of the last week. Nothing used means nobody can say. */
async function signingDaysLeft(left: number) {
  const [row] = await db().select({ seconds: sql<number>`coalesce(sum(${used.amount}), 0)::float8`, since: sql<number>`extract(epoch from now() - min(${used.at}))::float8` })
    .from(used).where(and(eq(used.use, 'signing'), isNotNull(used.at), gt(used.at, lately(LOOKS_BACK_DAYS))))
  if (!row?.seconds) return null
  return Math.floor(left / (row.seconds / Math.max(1, row.since / DAY_S)))
}

export async function runningNow() {
  const [works, stopped, limits, hours, today, micros, faults] = await Promise.all([servicesNow(), stoppedNow(), limitsNow(), signingHours(), peopleToday(), microsToday(), whatBroke()])
  const left = Math.max(0, limits['signing-hours'] - hours.people - hours.tests)
  return {
    services: (Object.keys(SERVICES) as Service[]).map((service) => ({ service, name: SERVICES[service], ...works[service], stopped: stopped.has(service) })),
    signing: { people: hours.people, tests: hours.tests, of: limits['signing-hours'], days: await signingDaysLeft(left) },
    today: { people: today.all, back: today.back, micros },
    faults: faults.map(({ service, code, release, times, since, last }) => ({ service, code, release, times, since: since.toISOString(), last: last.toISOString() })),
    limits: (Object.keys(LIMITS) as Limit[]).map((name) => ({ name, says: LIMITS[name].says, counts: LIMITS[name].counts, value: limits[name] })),
  }
}
export type Running = Awaited<ReturnType<typeof runningNow>>
