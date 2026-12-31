// People, and how they come back.
import type { SomeWays } from '@kakite/core/ways'
import { bigint, boolean, index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { count, now, when } from './kinds.ts'

export const people = pgTable('people', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  isAnonymous: boolean('is_guest').notNull().default(false),
  createdAt: now('created_at'),
  updatedAt: now('updated_at'),
  /** The number of this person's newest change. Every change takes the next one, so a device can ask for "everything after 812". */
  n: count('n'),
  /** How many things have worked for them. A guest is asked to sign in after the third. */
  worked: integer('worked').notNull().default(0),
  /** Only what they changed. The rest is as usual, also when what's usual changes. */
  ways: jsonb('ways').$type<SomeWays>().notNull().default({}),
})

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('person')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    expiresAt: when('expires_at').notNull(),
    /** Always empty: the sign-in library wants a place for it, and we don't keep it. */
    ipAddress: text('address'),
    userAgent: text('device'),
    createdAt: now('created_at'),
    updatedAt: now('updated_at'),
  },
  (t) => [index('sessions_person').on(t.userId)],
)

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('person')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    providerId: text('provider').notNull(),
    accountId: text('account').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: when('access_token_expires_at'),
    refreshTokenExpiresAt: when('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: now('created_at'),
    updatedAt: now('updated_at'),
  },
  (t) => [index('accounts_person').on(t.userId), uniqueIndex('accounts_once').on(t.providerId, t.accountId)],
)

export const codes = pgTable(
  'codes',
  {
    id: uuid('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: when('expires_at').notNull(),
    createdAt: now('created_at'),
    updatedAt: now('updated_at'),
  },
  (t) => [index('codes_identifier').on(t.identifier)],
)

/** How often somebody has asked, so nobody can guess codes or fill the place with guests. */
export const asks = pgTable('asks', {
  id: uuid('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
})

/** Somebody deleted everything. Only their number, which says nothing by itself, so their other devices throw their copies away too. */
export const deleted = pgTable('deleted', { person: uuid('person').primaryKey(), at: now('at') })

/** A number that somebody had before: an account that was put together with another one of theirs, or the guest they were before they signed in. The address of such an account still opens the one there is now, and a device that knew it by its old number finds out. A guest has no address, and theirs is only here until no copy of the database knows them any more. */
export const joined = pgTable(
  'joined',
  {
    person: uuid('person').primaryKey(),
    email: text('email').unique(),
    now: uuid('now')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    at: now('at'),
  },
  (t) => [index('joined_now').on(t.now)],
)
