// The apps they connected, and what an action there does to the world.
import type { AppStands, MayDo } from '@kakite/core/apps/app'
import { sql } from 'drizzle-orm'
import { bigint, boolean, index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { now, when } from './kinds.ts'
import { people } from './people.ts'

/** An app they connected. The key to it is at Composio, or locked in here for one they added by its address. */
export const connected = pgTable(
  'connected',
  {
    id: uuid('id').primaryKey(),
    owner: uuid('owner')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    n: bigint('n', { mode: 'number' }).notNull(),
    app: text('app').notNull(),
    name: text('name').notNull(),
    /** Who they are at Composio. It stays the same when a guest signs in, so what they connected before still works. */
    there: uuid('there').notNull(),
    /** This one connection's own number at Composio. Everything is done with exactly this one. */
    account: text('account'),
    /** On its page right now. `lock`: only what comes back with its secret counts. */
    link: jsonb('link').$type<{ account?: string; there?: string; lock: string; at: number }>(),
    who: text('who'),
    called: text('called'),
    stands: text('stands').$type<AppStands>().notNull().default('coming'),
    may: jsonb('may').$type<Partial<MayDo>>().notNull().default({}),
    uses: text('uses')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Only for one they added themselves. */
    address: text('address'),
    /** Locked with a secret that isn't in here: `seal.ts`. */
    keys: text('keys'),
    /** What it said it can do when it was last looked at. `print` stands for every word of it. */
    does: jsonb('does')
      .$type<
        {
          name: string
          says: string
          print: string
          /** It says itself that it changes something. */ changes?: true
          /** Or that it only looks. */ looks?: true
        }[]
      >()
      .notNull()
      .default([]),
    /** They said that these only look. It counts for these very words. */
    trusts: jsonb('trusts').$type<Record<string, string>>().notNull().default({}),
    endsAt: when('ends_at'),
    gone: boolean('gone').notNull().default(false),
    madeAt: now('made_at'),
    stoodAt: now('stood_at'),
  },
  (t) => [uniqueIndex('connected_owner_n').on(t.owner, t.n), index('connected_account').on(t.account)],
)

/** Keys that nobody needs any more. The database writes them here itself, in the same step in which an app is disconnected or somebody deletes everything, so none is ever left behind. The live program gives them back. */
export const givenBack = pgTable(
  'given_back',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    account: text('account'),
    /** Which app it was: a locked key only opens with that. */
    of: uuid('of').notNull(),
    app: text('app').notNull(),
    address: text('address'),
    keys: text('keys'),
    tries: integer('tries').notNull().default(0),
    nextAt: now('next_at'),
  },
  (t) => [index('given_back_next').on(t.nextAt)],
)

/** What an action of an app does to the world. Worked out once from what its maker wrote, and the same for everybody. */
export const actions = pgTable('actions', {
  name: text('name').primaryKey(),
  /** Stands for its maker's description. Another one means that it's worked out again. */
  print: text('print').notNull(),
  is: text('is').$type<'reads' | 'mine' | 'others' | 'gone' | 'money' | 'lock'>().notNull(),
  /** Its inputs, by what they're for. */
  inputs: jsonb('inputs')
    .$type<{ people: string[]; place: string[]; changes: string[]; to: string[]; about: string[]; words: string[] }>()
    .notNull(),
  at: now('at'),
})
