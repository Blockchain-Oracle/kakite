// Who's asking. A guest first, with no name and no questions. Then Google, Apple or a code by email, and what they made comes along.
import { createHash } from 'node:crypto'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { anonymous, emailOTP } from 'better-auth/plugins'
import { and, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { z } from 'zod'
import { v7 as newId } from 'uuid'
import { Fault, type FaultCode } from '@kakite/core/faults'
import { permissions } from '@kakite/core/apps/app'
import { USUAL_WAYS, type SomeWays, type Ways } from '@kakite/core/ways'
import { db } from './db/index.ts'
import { askedTooOften } from './asks.ts'
import { accounts, codes, deleted, joined, people, sessions, talkLinks } from './db/schema.ts'
import { env } from './env.ts'
import { handOver, MAKE_PASS, USE_PASS } from './hand-over.ts'
import { bringTogether, codeNameOf } from './things.ts'
import { TALK_CHANNEL, tellDevices } from './turn.ts'

const MINUTE = 60,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR
const SIGNED_IN_FOR = 90 * DAY
export const CODE_LASTS = 10 * MINUTE
const CODE_LENGTH = 6
const CODE_TRIES = 5
const SEND_CODE = '/email-otp/send-verification-otp'
/** For one address. A whole classroom, or everybody on one phone network, can share it. */
export const ASKS = {
  codes: { window: 10 * MINUTE, max: 60 },
  tries: { window: 10 * MINUTE, max: 200 },
  guests: { window: 10 * MINUTE, max: 300 },
  rest: { window: MINUTE, max: 120 },
}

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
const DOORS = [
  '/sign-in/anonymous',
  SEND_CODE,
  '/sign-in/email-otp',
  '/sign-in/social',
  '/sign-out',
  MAKE_PASS,
  USE_PASS,
]
const BACK_FROM_GOOGLE = '/callback/'

type Asked = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0]
/** This browser still holds a sign-in that's over: they were signed out from another device, or were away for too long. The library would throw the new one out together with it, after the page has said "You're signed in". */
async function withoutTheOld({ headers, context, getSignedCookie }: Asked) {
  const { sessionToken, sessionData, dontRememberToken } = context.authCookies,
    ours = [sessionToken, sessionData, dontRememberToken].map(({ name }) => `${name}=`)
  const cookies = headers?.get('cookie')?.split(/; */) ?? []
  if (!cookies.some((one) => one.startsWith(ours[0]!))) return
  const token = await getSignedCookie(sessionToken.name, context.secret),
    there = token ? await context.internalAdapter.findSession(token) : null
  if (there && there.session.expiresAt > new Date()) return
  return {
    context: {
      headers: new Headers({ cookie: cookies.filter((one) => !ours.some((name) => one.startsWith(name))).join('; ') }),
    },
  }
}

/** Asked before a new code is made, so the last one that was sent still works. */
const atTheDoor = createAuthMiddleware(async (asked) => {
  const { path, body, request } = asked
  if (request && !DOORS.includes(path) && !path.startsWith(BACK_FROM_GOOGLE)) throw new APIError('NOT_FOUND')
  if (path.startsWith('/sign-in') || path.startsWith(BACK_FROM_GOOGLE)) return withoutTheOld(asked)
  if (path !== SEND_CODE) return
  if (typeof body?.email !== 'string' || body.type !== 'sign-in') throw new APIError('BAD_REQUEST')
  const code: FaultCode = 'too-fast'
  // Only a print of the address, so no list of addresses stays behind.
  if (
    await askedTooOften(
      `code-to:${createHash('sha256').update(body.email.trim().toLowerCase()).digest('hex')}`,
      CODES_TO_ONE,
    )
  )
    throw new APIError('TOO_MANY_REQUESTS', { code, message: code })
})

type Adapter = {
  findUserById: (id: string) => Promise<{ email: string } | null>
  deleteUser: (id: string) => Promise<unknown>
}
/** An address of an account that was put together with another one. The library knows nobody by it and has just made somebody new, so that one goes, and they're in their own. */
async function whoItIsNow(id: string, library: Adapter | undefined) {
  const made = await library?.findUserById(id),
    [its] = made
      ? await db().select({ now: joined.now }).from(joined).where(eq(joined.email, made.email.toLowerCase()))
      : []
  if (!its) return id
  await library?.deleteUser(id)
  return its.now
}

const makeAuth = ({ sendCode }: Mail) =>
  betterAuth({
    appName: 'Kakite',
    baseURL: env.address,
    secret: env.secret,
    database: drizzleAdapter(db(), {
      provider: 'pg',
      transaction: true,
      schema: { user: people, session: sessions, account: accounts, verification: codes },
    }),
    // Our server's front door writes this header itself, and throws away what a visitor puts in it. It's only for counting who asks too often.
    advanced: {
      cookiePrefix: 'kakite',
      ipAddress: { ipAddressHeaders: ['x-forwarded-for'] },
      database: { generateId: () => newId() },
    },
    session: { expiresIn: SIGNED_IN_FOR, updateAge: DAY },
    // Where somebody was is nobody's business. Their browser's name stays, so they can see where they're signed in.
    databaseHooks: {
      session: {
        create: {
          before: async (session, asked) => ({
            data: {
              ...session,
              ipAddress: null,
              userId: await whoItIsNow(session.userId, asked?.context.internalAdapter),
            },
          }),
        },
      },
    },
    rateLimit: {
      // Counted by us. The library starts anew only when nobody came for the whole time, which shuts a busy school out, and it throws away what others count here for an hour.
      enabled: true,
      customStorage: {
        consume: async (key, rule) => ({ allowed: !(await askedTooOften(key, rule)), retryAfter: null }),
      },
      ...ASKS.rest,
      customRules: {
        [SEND_CODE]: ASKS.codes,
        '/sign-in/email-otp': ASKS.tries,
        [USE_PASS]: ASKS.tries,
        '/sign-in/anonymous': ASKS.guests,
      },
    },
    socialProviders: {
      ...(env.google && { google: { ...env.google, prompt: 'select_account' as const } }),
      ...(env.apple && { apple: env.apple }),
    },
    // Its messages can hold an email, or what was asked of the database. What it's called is enough to find it.
    logger: {
      log: (level, message) => {
        if (level === 'error') console.error('sign-in', message.split(/[:\n]/)[0])
      },
    },
    hooks: { before: atTheDoor, after: sayIfNotSent },
    plugins: [
      handOver(),
      anonymous({
        generateName: () => 'Guest',
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await bringTogether(anonymousUser.user.id, newUser.session.userId)
        },
      }),
      emailOTP({
        otpLength: CODE_LENGTH,
        expiresIn: CODE_LASTS,
        allowedAttempts: CODE_TRIES,
        storeOTP: 'hashed',
        sendVerificationOTP: async ({ email, otp }, asked) => {
          try {
            await sendCode(email, otp)
          } catch (error) {
            if (asked?.request) notSent.add(asked.request)
            throw error
          }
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
  return {
    id: user.id,
    guest: Boolean(user.isAnonymous),
    email: user.isAnonymous ? '' : user.email,
    name: user.isAnonymous ? '' : user.name,
    session: session.id,
  }
}

const isRunner = (email: string | null) => Boolean(email && env.runners.includes(email.toLowerCase()))
/** By any address that opens their account. When two of theirs became one, the one that ended may have been the one that runs Kakite. */
export async function runsKakite(who: Who | undefined) {
  if (!who || who.guest || !env.runners.length) return false
  return (
    isRunner(who.email) ||
    (await db().select({ email: joined.email }).from(joined).where(eq(joined.now, who.id))).some(({ email }) =>
      isRunner(email),
    )
  )
}

export type Device = { id: string; what: string; lastSeen: string; here: boolean }

/** Where this person is signed in, newest first. */
export async function devicesOf({ id, session }: Who): Promise<Device[]> {
  const rows = await db().select().from(sessions).where(eq(sessions.userId, id)).orderBy(desc(sessions.updatedAt))
  return rows.map((row) => ({
    id: row.id,
    what: row.userAgent ?? '',
    lastSeen: row.updatedAt.toISOString(),
    here: row.id === session,
  }))
}

/** One other device, or all of them. They hear of it at once: then they ask for what's new, and find out they're signed out. */
export async function signOutElsewhere({ id, session }: Who, device?: string) {
  await db()
    .delete(sessions)
    .where(and(eq(sessions.userId, id), ne(sessions.id, session), device ? eq(sessions.id, device) : undefined))
  await tellDevices(db(), id)
}

/** How many things have worked for them, and how they like it. */
export async function known(person: string): Promise<{ worked: number; ways: Ways }> {
  const [row] = await db()
    .select({ worked: people.worked, ways: people.ways })
    .from(people)
    .where(eq(people.id, person))
  return {
    worked: row?.worked ?? 0,
    ways: { ...USUAL_WAYS, ...row?.ways, apps: permissions(row?.ways.apps ?? USUAL_WAYS.apps) },
  }
}

/** Each way by itself, so two devices changing two things don't undo each other. */
export async function setWays(person: string, change: SomeWays) {
  await db()
    .update(people)
    .set({ ways: sql`${people.ways} || ${JSON.stringify(change)}::jsonb` })
    .where(eq(people.id, person))
  await tellDevices(db(), person)
}

/** Everything, for good. What they used stays as numbers that belong to nobody. Their other devices hear of it now, or the next time they're opened. */
export async function deleteEverything(person: string) {
  await db().transaction(async (tx) => {
    // Held first, so it can't become one with another account halfway through.
    const [who] = await tx.select({ email: people.email }).from(people).where(eq(people.id, person)).for('update')
    if (!who) {
      const [its] = await tx.select({ now: joined.now }).from(joined).where(eq(joined.person, person))
      // It has just become one with another account of theirs, and there's more in that than they saw when they pressed.
      if (its) throw new Fault('somebody-else')
      return
    }
    // The numbers they had before, too: a device or a copy of the database may still know them by those.
    const before = await tx
      .select({ person: joined.person, email: joined.email })
      .from(joined)
      .where(eq(joined.now, person))
    await tx
      .insert(deleted)
      .values([person, ...before.map((one) => one.person)].map((one) => ({ person: one })))
      .onConflictDoNothing()
    // Codes to sign in are kept by the address they went to, not by the person.
    await tx.delete(codes).where(
      inArray(
        codes.identifier,
        [who, ...before].flatMap(({ email }) => (email ? [codeNameOf(email)] : [])),
      ),
    )
    const open = await tx
      .select({ code: talkLinks.code })
      .from(talkLinks)
      .where(and(eq(talkLinks.owner, person), isNull(talkLinks.endedAt)))
    await tx.delete(people).where(eq(people.id, person))
    // Whoever is in a talk of theirs right now is told that it's over.
    for (const { code } of open) await tx.execute(sql`select pg_notify(${TALK_CHANNEL}, ${code})`)
    await tellDevices(tx, person)
  })
}

/** The numbers this account had before, also the ones they had as a guest. A device may still have something waiting under one of them, and by them it knows that they're the same person. */
export const numbersBefore = async (person: string) =>
  (await db().select({ person: joined.person }).from(joined).where(eq(joined.now, person))).map((one) => one.person)

/** Signing out somewhere else isn't this: then what's waiting on a device still waits for them. */
export const wasDeleted = async (person: string) => (await deletedOf([person])).length > 0
/** More people than this never had something waiting on one device. */
const MOST_ASKED = 50
export async function deletedOf(all: string[]) {
  const asked = all.filter((one) => z.uuid().safeParse(one).success).slice(0, MOST_ASKED)
  return asked.length
    ? (await db().select({ person: deleted.person }).from(deleted).where(inArray(deleted.person, asked))).map(
        ({ person }) => person,
      )
    : []
}
