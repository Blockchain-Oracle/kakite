// What whoever runs Kakite sees: what works, what's used and what broke. Only counts. Never a name, a word or a video.
import { eq, gt, sql } from 'drizzle-orm'
import { LIMITS, SERVICES, type Limit, type Service } from '@kakite/core/limits'
import { whatBroke } from './broke.ts'
import { COPY, notedAs, TOO_OLD_MS, WATCH } from './tell.ts'
import { env } from './env.ts'
import { whatsLeft } from './running-out.ts'
import { db } from './db/index.ts'
import { people, sessions, used } from './db/schema.ts'
import { limitsNow, signingHours, stoppedNow } from './limits.ts'
import { servicesNow } from './services.ts'

/** It looks every minute. */
const WATCH_IS_AWAY_MS = 600_000
const lately = (days: number) => sql`now() - ${`${days} days`}::interval`

async function peopleToday() {
  const [row] = await db()
    .select({
      all: sql<number>`count(distinct ${people.id})::int`,
      back: sql<number>`count(distinct ${people.id}) filter (where ${people.createdAt} < now() - interval '1 day')::int`,
    })
    .from(sessions)
    .innerJoin(people, eq(people.id, sessions.userId))
    .where(gt(sessions.updatedAt, lately(1)))
  return row ?? { all: 0, back: 0 }
}

async function microsToday() {
  const [row] = await db()
    .select({ micros: sql<number>`coalesce(sum(${used.micros}), 0)::float8` })
    .from(used)
    .where(gt(used.at, lately(1)))
  return row?.micros ?? 0
}

export async function runningNow() {
  const [works, stopped, limits, hours, today, micros, faults, left, copy, watch] = await Promise.all([
    servicesNow(),
    stoppedNow(),
    limitsNow(),
    signingHours(),
    peopleToday(),
    microsToday(),
    whatBroke(),
    whatsLeft(),
    notedAs(COPY),
    notedAs(WATCH),
  ])
  return {
    services: (Object.keys(SERVICES) as Service[]).map((service) => ({
      service,
      name: SERVICES[service],
      ...works[service],
      stopped: stopped.has(service),
    })),
    signing: {
      people: hours.people,
      tests: hours.tests,
      of: limits['signing-hours'],
      days: left.find(({ what }) => what === 'signing')?.days ?? null,
    },
    left: left.filter(({ what }) => what !== 'signing'),
    copy: {
      ...(copy && {
        at: copy.at.toISOString(),
        size: Number(copy.says.size),
        isOld: Date.now() - copy.at.getTime() > TOO_OLD_MS,
      }),
      hasPlace: Boolean(env.outside),
    },
    watch: watch && { at: watch.at.toISOString(), isAway: Date.now() - watch.at.getTime() > WATCH_IS_AWAY_MS },
    today: { people: today.all, back: today.back, micros },
    faults: faults.map(({ service, code, release, times, since, last }) => ({
      service,
      code,
      release,
      times,
      since: since.toISOString(),
      last: last.toISOString(),
    })),
    limits: (Object.keys(LIMITS) as Limit[]).map((name) => ({
      name,
      says: LIMITS[name].says,
      counts: LIMITS[name].counts,
      value: limits[name],
    })),
  }
}
export type Running = Awaited<ReturnType<typeof runningNow>>
