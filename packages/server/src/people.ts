// Who's asking. A guest first, with no name and no questions. Then Google, Apple or a code by email, and what they made comes along.
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { anonymous, emailOTP } from 'better-auth/plugins'
import { and, asc, desc, eq, isNull, ne, sql } from 'drizzle-orm'
import { z } from 'zod'
import { v7 as newId } from 'uuid'
import { Fault, type FaultCode } from '@kakite/core/faults'
import { permissions } from '@kakite/core/apps'
import { USUAL_WAYS, type SomeWays, type Ways } from '@kakite/core/ways'
import { db } from './db/index.ts'
import { askedTooOften } from './asks.ts'
import { accounts, cards, codes, connected, deleted, files, jobs, people, sessions, shared, things } from './db/schema.ts'
import { env } from './env.ts'
import { handOver, MAKE_PASS, USE_PASS } from './hand-over.ts'
import { moveThings } from './things.ts'
import { tellDevices } from './turn.ts'

const MINUTE = 60, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const SIGNED_IN_FOR = 90 * DAY
export const CODE_LASTS = 10 * MINUTE
const CODE_LENGTH = 6
const CODE_TRIES = 5
const SEND_CODE = '/email-otp/send-verification-otp'
/** For one address. A whole classroom, or everybody on one phone network, can share it. */
const ASKS = { codes: { window: 10 * MINUTE, max: 60 }, tries: { window: 10 * MINUTE, max: 200 }, guests: { window: 10 * MINUTE, max: 60 }, rest: { window: MINUTE, max: 120 } }

/** For one inbox, whoever asks. So nobody can fill somebody else's with codes. */
const CODES_TO_ONE = { window: 10 * MINUTE, max: 5 }

type Mail = { sendCode(to: string, code: string): Promise<void> }

/** The library says "sent" even when sending broke, so what really happened is written on the request, and said at the end. */
const notSent = new WeakSet<Request>()
const sayIfNotSent = createAuthMiddleware(async ({ request }) => {
  const code: FaultCode = 'email-not-sent'
  if (request && notSent.has(request)) throw new APIError('BAD_GATEWAY', { code, message: code })
})

/** Better Auth opens many more doors, for passwords and changing emails. We have neither, so from outside only these exist. */
const DOORS = ['/sign-in/anonymous', SEND_CODE, '/sign-in/email-otp', '/sign-in/social', '/sign-out', MAKE_PASS, USE_PASS]
const BACK_FROM_GOOGLE = '/callback/'

/** Asked before a new code is made, so the last one that was sent still works. */
const atTheDoor = createAuthMiddleware(async ({ path, body, request }) => {
  if (request && !DOORS.includes(path) && !path.startsWith(BACK_FROM_GOOGLE)) throw new APIError('NOT_FOUND')
  if (path !== SEND_CODE) return
  if (typeof body?.email !== 'string' || body.type !== 'sign-in') throw new APIError('BAD_REQUEST')
  const code: FaultCode = 'too-fast'
  if (await askedTooOften(`code-to:${body.email.trim().toLowerCase()}`, CODES_TO_ONE)) throw new APIError('TOO_MANY_REQUESTS', { code, message: code })
})

const makeAuth = ({ sendCode }: Mail) => betterAuth({
  appName: 'Kakite',
  baseURL: env.address,
  secret: env.secret,
  database: drizzleAdapter(db(), { provider: 'pg', transaction: true, schema: { user: people, session: sessions, account: accounts, verification: codes } }),
  // Our server's front door writes this header itself, and throws away what a visitor puts in it. It's only for counting who asks too often.
  advanced: { cookiePrefix: 'kakite', ipAddress: { ipAddressHeaders: ['x-forwarded-for'] }, database: { generateId: () => newId() } },
  session: { expiresIn: SIGNED_IN_FOR, updateAge: DAY },
  // Where somebody was is nobody's business. Their browser's name stays, so they can see where they're signed in.
  databaseHooks: { session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null } }) } } },
  rateLimit: {
    // Counted by us. The library starts anew only when nobody came for the whole time, which shuts a busy school out, and it throws away what others count here for an hour.
    enabled: true, customStorage: { consume: async (key, rule) => ({ allowed: !(await askedTooOften(key, rule)), retryAfter: null }) }, ...ASKS.rest,
    customRules: { [SEND_CODE]: ASKS.codes, '/sign-in/email-otp': ASKS.tries, [USE_PASS]: ASKS.tries, '/sign-in/anonymous': ASKS.guests },
  },
  socialProviders: { ...(env.google && { google: { ...env.google, prompt: 'select_account' as const } }), ...(env.apple && { apple: env.apple }) },
  // Its messages can hold an email, or what was asked of the database. What it's called is enough to find it.
  logger: { log: (level, message) => { if (level === 'error') console.error('sign-in', message.split(/[:\n]/)[0]) } },
  hooks: { before: atTheDoor, after: sayIfNotSent },
  plugins: [
    handOver(),
    anonymous({ generateName: () => 'Guest', onLinkAccount: async ({ anonymousUser, newUser }) => { await moveThings(anonymousUser.user.id, newUser.user.id) } }),
    emailOTP({
      otpLength: CODE_LENGTH, expiresIn: CODE_LASTS, allowedAttempts: CODE_TRIES, storeOTP: 'hashed',
      sendVerificationOTP: async ({ email, otp }, asked) => {
        try { await sendCode(email, otp) } catch (error) { if (asked?.request) notSent.add(asked.request); throw error }
      },
    }),
  ],
})
export type Auth = ReturnType<typeof makeAuth>

const kept = globalThis as { kakiteAuth?: Auth }
export const openAuth = (mail: Mail) => (kept.kakiteAuth ??= makeAuth(mail))

export type Who = { id: string; guest: boolean; email: string; name: string; session: string }

/** Whoever this request comes from, or nobody yet. */
export async function whoIs(auth: Auth, headers: Headers): Promise<Who | undefined> {
  const found = await auth.api.getSession({ headers })
  if (!found) return
  const { user, session } = found
  return { id: user.id, guest: Boolean(user.isAnonymous), email: user.isAnonymous ? '' : user.email, name: user.isAnonymous ? '' : user.name, session: session.id }
}

export const runsKakite = (who: Who | undefined) => Boolean(who && !who.guest && env.runners.includes(who.email.toLowerCase()))

export type Device = { id: string; what: string; lastSeen: string; here: boolean }

/** Where this person is signed in, newest first. */
export async function devicesOf({ id, session }: Who): Promise<Device[]> {
  const rows = await db().select().from(sessions).where(eq(sessions.userId, id)).orderBy(desc(sessions.updatedAt))
  return rows.map((row) => ({ id: row.id, what: row.userAgent ?? '', lastSeen: row.updatedAt.toISOString(), here: row.id === session }))
}

/** One other device, or all of them. They hear of it at once: then they ask for what's new, and find out they're signed out. */
export async function signOutElsewhere({ id, session }: Who, device?: string) {
  await db().delete(sessions).where(and(eq(sessions.userId, id), ne(sessions.id, session), device ? eq(sessions.id, device) : undefined))
  await tellDevices(db(), id)
}

/** How many things have worked for them, and how they like it. */
export async function known(person: string): Promise<{ worked: number; ways: Ways }> {
  const [row] = await db().select({ worked: people.worked, ways: people.ways }).from(people).where(eq(people.id, person))
  return { worked: row?.worked ?? 0, ways: { ...USUAL_WAYS, ...row?.ways, apps: permissions(row?.ways.apps ?? USUAL_WAYS.apps) } }
}

/** Each way by itself, so two devices changing two things don't undo each other. */
export async function setWays(person: string, change: SomeWays) {
  await db().update(people).set({ ways: sql`${people.ways} || ${JSON.stringify(change)}::jsonb` }).where(eq(people.id, person))
  await tellDevices(db(), person)
}

/** A copy of everything we have about somebody, in plain words. */
export async function copyOf(person: string) {
  const [who] = await db().select().from(people).where(eq(people.id, person))
  if (!who) throw new Fault('who-is-this')
  const theirs = await db().select().from(things).where(and(eq(things.owner, person), eq(things.gone, false))).orderBy(asc(things.madeAt))
  const asked = await db().select().from(jobs).where(and(eq(jobs.owner, person), eq(jobs.gone, false))).orderBy(asc(jobs.madeAt)), out = await db().select().from(cards).where(eq(cards.owner, person)).orderBy(asc(cards.madeAt))
  const apps = await db().select().from(connected).where(and(eq(connected.owner, person), eq(connected.gone, false))).orderBy(asc(connected.madeAt))
  const made = await db().select().from(files).where(and(eq(files.owner, person), eq(files.gone, false))).orderBy(asc(files.madeAt))
  const links = await db().select().from(shared).where(and(eq(shared.owner, person), isNull(shared.goneAt))).orderBy(asc(shared.madeAt))
  return {
    you: { name: who.isAnonymous ? null : who.name, email: who.isAnonymous ? null : who.email, since: who.createdAt, ways: { ...USUAL_WAYS, ...who.ways, apps: permissions(who.ways.apps ?? USUAL_WAYS.apps) } },
    things: theirs.map(({ kind, words, body, madeAt, changedAt }) => ({ kind, words, ...body, madeAt, changedAt })),
    apps: apps.map(({ name, who: its, called, stands, may, uses, address, madeAt }) => ({ name, as: its, called, stands, may, uses, address, madeAt })),
    asked: asked.map(({ asked: words, talked, steps, shows, madeAt }) => ({ asked: words, ...(talked.length > 0 && { talked: talked.map(({ asked: then, says, rows, links: from, at }) => ({ asked: then, said: says, rows, from, at })) }), done: steps.map(({ says, app, stands, link }) => ({ says, app, stands, link })), said: shows.says, madeAt })),
    // The files themselves are saved from the Library, one by one.
    made: made.map(({ name, kind, size, asked: words, open, madeAt }) => ({ name, kind, size, asked: words, open, madeAt })),
    links: links.map(({ parts, of, madeAt }) => ({ words: parts.map(({ says }) => says).join(' '), of, madeAt })),
    sent: out.filter(row => row.place.forgotten !== true).map(({ to, about, words, app, stands, link, madeAt, stoodAt }) => ({ to, about, words, app, stands, link, madeAt, stoodAt })),
  }
}

/** Everything, for good. What they used stays as numbers that belong to nobody. Their other devices hear of it now, or the next time they're opened. */
export async function deleteEverything(person: string) {
  await db().transaction(async (tx) => {
    await tx.insert(deleted).values({ person }).onConflictDoNothing()
    await tx.delete(people).where(eq(people.id, person))
    await tellDevices(tx, person)
  })
}

/** Signing out somewhere else isn't this: then what's waiting on a device still waits for them. */
export async function wasDeleted(person: string) {
  if (!z.uuid().safeParse(person).success) return false
  return Boolean((await db().select().from(deleted).where(eq(deleted.person, person))).length)
}
