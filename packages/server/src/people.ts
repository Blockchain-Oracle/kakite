// Who's asking. A guest first, with no name and no questions. Then Google, Apple or a code by email, and what they made comes along.
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'
import { anonymous, emailOTP } from 'better-auth/plugins'
import { and, asc, desc, eq, ne } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { Fault } from '@kakite/core/faults'
import { db } from './db/index.ts'
import { accounts, asks, codes, people, sessions, things } from './db/schema.ts'
import { env } from './env.ts'
import { moveThings } from './things.ts'

const MINUTE = 60, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const SIGNED_IN_FOR = 90 * DAY
export const CODE_LASTS = 10 * MINUTE
const CODE_LENGTH = 6
const CODE_TRIES = 5
/** For one address. Enough for a family or a classroom, not for a script. */
const ASKS = { codes: { window: 10 * MINUTE, max: 8 }, tries: { window: 10 * MINUTE, max: 30 }, guests: { window: HOUR, max: 60 }, rest: { window: MINUTE, max: 120 } }

type Mail = { sendCode(to: string, code: string): Promise<void> }

const makeAuth = ({ sendCode }: Mail) => betterAuth({
  appName: 'Kakite',
  baseURL: env.address,
  secret: env.secret,
  database: drizzleAdapter(db(), { provider: 'pg', transaction: true, schema: { user: people, session: sessions, account: accounts, verification: codes, rateLimit: asks } }),
  // Our server's front door writes this header itself, and throws away what a visitor puts in it.
  advanced: { cookiePrefix: 'kakite', ipAddress: { ipAddressHeaders: ['x-forwarded-for'] }, database: { generateId: () => newId() } },
  session: { expiresIn: SIGNED_IN_FOR, updateAge: DAY },
  rateLimit: {
    enabled: true, storage: 'database', ...ASKS.rest,
    customRules: { '/email-otp/send-verification-otp': ASKS.codes, '/sign-in/email-otp': ASKS.tries, '/sign-in/anonymous': ASKS.guests },
  },
  socialProviders: { ...(env.google && { google: { ...env.google, prompt: 'select_account' as const } }), ...(env.apple && { apple: env.apple }) },
  plugins: [
    anonymous({ generateName: () => 'Guest', onLinkAccount: async ({ anonymousUser, newUser }) => { await moveThings(anonymousUser.user.id, newUser.user.id) } }),
    emailOTP({
      otpLength: CODE_LENGTH, expiresIn: CODE_LASTS, allowedAttempts: CODE_TRIES, storeOTP: 'hashed',
      // We wait for it, so a person hears at once when it didn't go out. There's nothing to give away: any email may sign in.
      sendVerificationOTP: async ({ email, otp }) => sendCode(email, otp),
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

export const signOutThere = ({ id, session }: Who, device: string) =>
  db().delete(sessions).where(and(eq(sessions.userId, id), eq(sessions.id, device), ne(sessions.id, session)))
export const signOutEverywhereElse = ({ id, session }: Who) =>
  db().delete(sessions).where(and(eq(sessions.userId, id), ne(sessions.id, session)))

/** A copy of everything we have about somebody, in plain words. */
export async function copyOf(person: string) {
  const [who] = await db().select().from(people).where(eq(people.id, person))
  if (!who) throw new Fault('who-is-this')
  const theirs = await db().select().from(things).where(and(eq(things.owner, person), eq(things.gone, false))).orderBy(asc(things.madeAt))
  return {
    you: { name: who.isAnonymous ? null : who.name, email: who.isAnonymous ? null : who.email, since: who.createdAt },
    things: theirs.map(({ kind, words, body, madeAt, changedAt }) => ({ kind, words, ...body, madeAt, changedAt })),
  }
}

/** Everything, for good. What they used stays as numbers that belong to nobody. */
export async function deleteEverything(person: string) {
  await db().delete(people).where(eq(people.id, person))
}
