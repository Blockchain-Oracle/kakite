// Running Kakite: what's used, what's switched off, what broke. Never anybody's words.
import { sql } from 'drizzle-orm'
import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core'
import { count, now, when } from './kinds.ts'
import { people } from './people.ts'

export const used = pgTable(
  'used',
  {
    id: uuid('id').primaryKey(),
    person: uuid('person').references(() => people.id, { onDelete: 'set null' }),
    /** Our own checks are counted apart, and stop first. */
    test: boolean('test').notNull().default(false),
    /** They were a guest when they used it, and haven't signed in since. Written down, because later on nobody can say it any more: whoever deletes everything isn't anybody. */
    ofGuest: boolean('of_guest').notNull().default(false),
    service: text('service').notNull(),
    use: text('use'),
    /** Seconds for signing and calls, millionths of a dollar for thinking. */
    amount: count('amount'),
    micros: count('micros'),
    /** It's still going on. */
    open: boolean('open').notNull().default(false),
    /** It holds one of the live places. Reading a film doesn't. */
    live: boolean('live').notNull().default(false),
    /** Sign-Speak's own names, so we can hang up a call, or ask how a reading is going, and delete the film there. */
    theirs: text('theirs'),
    film: text('film'),
    at: now('at'),
    seenAt: now('seen_at'),
  },
  (t) => [
    index('used_person').on(t.person, t.use, t.at),
    index('used_service').on(t.service, t.at),
    index('used_open')
      .on(t.service)
      .where(sql`${t.open}`),
    index('used_film')
      .on(t.film)
      .where(sql`${t.film} is not null`),
  ],
)

export const limits = pgTable('limits', {
  name: text('name').primaryKey(),
  value: bigint('value', { mode: 'number' }).notNull(),
  changedAt: now('changed_at'),
})

export const switches = pgTable('switches', {
  service: text('service').primaryKey(),
  stopped: boolean('stopped').notNull(),
  changedAt: now('changed_at'),
})

export const broke = pgTable(
  'broke',
  {
    service: text('service').notNull(),
    code: text('code').notNull(),
    release: text('release').notNull(),
    times: integer('times').notNull().default(1),
    since: now('since'),
    last: now('last'),
    toldAt: when('told_at'),
  },
  (t) => [primaryKey({ columns: [t.service, t.code, t.release] })],
)

/** Small things that whoever runs Kakite should know, and when each was so: the last copy of the database, when somebody last looked from outside, what they were told already. */
/** What was deleted and isn't in the copy of the database that was brought back, because it was made after that copy. Only its number, so that a device that still has it can't bring it in again. Gone when no copy is that old any more. */
export const goneSince = pgTable('gone_since', {
  id: uuid('id').primaryKey(),
  what: text('what').notNull(),
  at: now('at'),
})

export const noted = pgTable('noted', {
  name: text('name').primaryKey(),
  says: jsonb('says').$type<Record<string, unknown>>().notNull().default({}),
  at: now('at'),
})
