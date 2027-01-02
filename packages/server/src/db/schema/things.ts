// What people keep in Kakite, and the cards that wait for their yes.
import type { AnAnswer } from '@kakite/core/asking/an-answer'
import type { Detail, Reader, Stands } from '@kakite/core/cards/card'
import type { Said } from '@kakite/core/cards/tone'
import { sql } from 'drizzle-orm'
import type { Draft } from '../../drafts.ts'
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { now, when } from './kinds.ts'
import { people } from './people.ts'

export const things = pgTable(
  'things',
  {
    id: uuid('id').primaryKey(),
    owner: uuid('owner')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    words: text('words').notNull(),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    /** This change's place in its owner's own count. */
    n: bigint('n', { mode: 'number' }).notNull(),
    madeAt: when('made_at').notNull(),
    changedAt: now('changed_at'),
    /** Deleted. The row stays, empty, so that their other devices hear about it. */
    gone: boolean('gone').notNull().default(false),
    /** The names of its last changes, newest at the end. So the same one sent twice counts once, and a late one is seen for what it is. */
    marks: uuid('marks')
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
  },
  (t) => [
    uniqueIndex('things_owner_n').on(t.owner, t.n),
    // Our server looks twice a second whose hour has come.
    index('things_again')
      .on(sql`(${t.body} ->> 'at')`)
      .where(sql`${t.kind} = 'routine' and not ${t.gone}`),
  ],
)

/** What they made Kakite forget about their people, so it isn't learned from the same place again. Made with our key: nobody can read out of it who or what that was. `memory.ts` */
export const unlearned = pgTable(
  'unlearned',
  {
    owner: uuid('owner')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    mark: text('mark').notNull(),
    at: now('at'),
  },
  (t) => [primaryKey({ columns: [t.owner, t.mark] })],
)

/** What waits for a yes, and what became of it. This row is also what sends it: there's no other list, so nothing can be sent from two places. */
export const cards = pgTable(
  'cards',
  {
    id: uuid('id').primaryKey(),
    owner: uuid('owner')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    n: bigint('n', { mode: 'number' }).notNull(),
    /** Things of one job that are shown together. */
    group: uuid('group'),
    /** Which way out it takes: `ways-out.ts`. */
    way: text('way').notNull(),
    does: text('does').notNull(),
    app: text('app'),
    account: text('account'),
    to: jsonb('to').$type<Reader[]>().notNull(),
    about: text('about'),
    words: text('words').notNull(),
    /** Everything else on it that they'll see, such as the day and the place. */
    more: jsonb('more').$type<Detail[]>().notNull().default([]),
    /** The answers they can pick from, the one on the card too. With a `way` in them they're the same words said warmer or shorter, theirs first. Nobody else sees them, so they're not in `print`, and they go as soon as one of them went. */
    answers: jsonb('answers').$type<(AnAnswer & { way?: Said['way'] })[]>().notNull().default([]),
    /** Where exactly it goes, in that app's own names. Nobody reads it, and it's in `print` too. */
    place: jsonb('place').$type<Record<string, unknown>>().notNull().default({}),
    print: text('print').notNull(),
    /** The same letter in that app's own drafts: `drafts.ts`. Only for them, so it's not in `print`. */
    draft: jsonb('draft').$type<Draft>(),
    stands: text('stands').$type<Stands>().notNull().default('waiting'),
    /** How often it was let out. An answer that comes late is for the try it belongs to. */
    tries: integer('tries').notNull().default(0),
    leavesAt: when('leaves_at'),
    why: text('why'),
    link: text('link'),
    madeAt: now('made_at'),
    changedAt: now('changed_at'),
    stoodAt: now('stood_at'),
  },
  (t) => [
    uniqueIndex('cards_owner_n').on(t.owner, t.n),
    // A job that waits looks here twice a second, if one of its cards still waits.
    index('cards_group')
      .on(t.group)
      .where(sql`${t.group} is not null`),
    index('cards_going')
      .on(t.stands)
      .where(sql`${t.stands} in ('counting', 'sending')`),
    index('cards_drafts')
      .on(t.changedAt)
      .where(
        sql`${t.way} = 'app' and ${t.does} = 'Send' and (${t.stands} in ('waiting', 'not-sent') or ${t.draft} is not null)`,
      ),
  ],
)
