// What runs out: the hours of signing, and the money at a service. Whoever runs Kakite hears it in time: at half, when two days are left, and when it's gone.
import { and, eq, gt, isNotNull, sql, type SQL } from 'drizzle-orm'
import { MICROS_IN_A_DOLLAR, SERVICES } from '@kakite/core/limits'
import { db } from './db/index.ts'
import { limits, noted, used } from './db/schema.ts'
import { limitsNow, signingHours } from './limits.ts'
import { serviceNow } from './services.ts'
import { canTell, note, onlyOne, post, type Post } from './tell.ts'

const DAY_S = 24 * 3_600,
  HOUR_S = 3_600
const LOOKS_BACK_DAYS = 7
/** When there's too little to go by, a day is too short to say how fast it goes. */
const SOON_DAYS = 2
/** It's still gone after this long, so they hear it again. */
const REMIND_AFTER_MS = 7 * DAY_S * 1_000

export type Left = {
  what: string
  name: string
  left: number
  /** What there was. Not every service says it. */ of?: number
  /** At the speed of the last week. Nothing used means nobody can say. */ days: number | null
  counts: 'seconds' | 'dollars'
  /** The service itself didn't answer, so there may be less. */ isGuess?: true
}
const STEPS = ['half', 'soon', 'gone'] as const
export type Step = (typeof STEPS)[number]

async function aDay(amount: SQL<number>, which: SQL | undefined) {
  const [row] = await db()
    .select({
      all: sql<number>`coalesce(sum(${amount}), 0)::float8`,
      since: sql<number>`extract(epoch from now() - min(${used.at}))::float8`,
    })
    .from(used)
    .where(and(which, isNotNull(used.at), gt(used.at, sql`now() - ${`${LOOKS_BACK_DAYS} days`}::interval`)))
  return row?.all ? row.all / Math.max(1, row.since / DAY_S) : 0
}
const daysOf = (left: number, day: number) => (day > 0 ? Math.floor(left / day) : null)

/** Everything that says how much of it is left. A service that doesn't answer right now isn't in it, so nothing is told because of that. */
export async function whatsLeft(): Promise<Left[]> {
  const [now, hours, { left: theirs }, { left: calls }, [put]] = await Promise.all([
      limitsNow(),
      signingHours(),
      serviceNow('sign-speak'),
      serviceNow('twilio'),
      db().select().from(limits).where(eq(limits.name, 'openai-put-in')),
    ]),
    all: Left[] = []
  const ours = Math.max(0, now['signing-hours'] - hours.people - hours.tests)
  // Sign-Speak counts everything that uses the same account, and we only count Kakite. Whichever is less is what's left.
  const signing = Math.min(ours, theirs ?? ours)
  all.push({
    what: 'signing',
    name: 'Signing',
    left: signing,
    of: now['signing-hours'],
    days: daysOf(signing, await aDay(sql`${used.amount}`, eq(used.use, 'signing'))),
    counts: 'seconds',
    ...(theirs === undefined && { isGuess: true }),
  })
  if (put && put.value > 0) {
    // OpenAI doesn't say what's left. So it's what was put in, without what we counted since.
    const [row] = await db()
        .select({ micros: sql<number>`coalesce(sum(${used.micros}), 0)::float8` })
        .from(used)
        .where(and(eq(used.service, 'openai'), gt(used.at, put.changedAt))),
      left = Math.max(0, put.value - (row?.micros ?? 0))
    all.push({
      what: 'openai',
      name: SERVICES.openai,
      left,
      of: put.value,
      days: daysOf(left, await aDay(sql`${used.micros}`, eq(used.service, 'openai'))),
      counts: 'dollars',
    })
  }
  if (calls !== undefined)
    all.push({
      what: 'twilio',
      name: SERVICES.twilio,
      left: calls,
      days: daysOf(calls, await aDay(sql`${used.micros}`, eq(used.service, 'twilio'))),
      counts: 'dollars',
    })
  return all
}

export function stepOf({ left, of, days }: Pick<Left, 'left' | 'of' | 'days'>): Step | undefined {
  if (left <= 0) return 'gone'
  if (days !== null && days <= SOON_DAYS) return 'soon'
  return of !== undefined && left <= of / 2 ? 'half' : undefined
}

const spoken = (value: number, counts: Left['counts']) =>
  counts === 'dollars' ? `$${(value / MICROS_IN_A_DOLLAR).toFixed(2)}` : `${(value / HOUR_S).toFixed(1)} hours`
function letterFor({ name, left, of, days, counts }: Left, step: Step) {
  const last =
      days === null
        ? ''
        : ` At the speed of the last week that’s enough for about ${days === 1 ? 'a day' : `${days} days`}.`,
    all = of === undefined ? '' : ` of ${spoken(of, counts)}`
  if (step === 'gone')
    return {
      subject: `Kakite: ${name} is used up`,
      words: `Nothing is left${all}. People are told before they start, and typing still works.`,
    }
  if (step === 'soon')
    return { subject: `Kakite: ${name} is nearly used up`, words: `${spoken(left, counts)}${all} left.${last}` }
  return { subject: `Kakite: half of ${name} is used`, words: `${spoken(left, counts)}${all} left.${last}` }
}

const noteOf = (what: string) => `left ${what}`
/** Once for each step down. When more than half is there again, it starts anew. */
export async function tellBeforeItRunsOut(send: Post = post, all?: Left[]) {
  if (!canTell(send)) return
  const looked = all ?? (await whatsLeft())
  for (const one of looked)
    await onlyOne(async (tx) => {
      const step = stepOf(one),
        name = noteOf(one.what),
        [told] = await tx.select().from(noted).where(eq(noted.name, name)),
        before = told?.says.step as Step | undefined
      if (!step) {
        if (told && !one.isGuess) await tx.delete(noted).where(eq(noted.name, name))
        return
      }
      const isFurther = !before || STEPS.indexOf(step) > STEPS.indexOf(before),
        isStillGone = step === 'gone' && before === 'gone' && Date.now() - told!.at.getTime() > REMIND_AFTER_MS
      if (!isFurther && !isStillGone) return
      await send(letterFor(one, step))
      await note(name, { step }, tx)
    })
}
