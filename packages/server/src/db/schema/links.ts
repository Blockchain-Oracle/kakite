// What others can see through a link: something signed, or a talk.
import type { Part } from '@kakite/core/signing/to-sign'
import type { Signer } from '@kakite/core/ways'
import { sql } from 'drizzle-orm'
import { index, integer, jsonb, pgTable, primaryKey, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { bytes, now, when } from './kinds.ts'
import { people } from './people.ts'

/** Something signed, behind a link. Whoever has the code can watch it. Taken back, only who it was from stays for a while, so the page can say so. */
export const shared = pgTable(
  'shared',
  {
    id: uuid('id').primaryKey(),
    owner: uuid('owner')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    code: text('code').notNull().unique(),
    signer: text('signer').$type<Signer>().notNull(),
    parts: jsonb('parts').$type<Part[]>().notNull(),
    /** What it was made from, when they wanted that behind it too. */
    of: text('of'),
    madeAt: now('made_at'),
    goneAt: when('gone_at'),
  },
  (t) => [index('shared_owner').on(t.owner, t.madeAt)],
)
/** One sentence of it, made the first time somebody needs it. */
export const sharedFilms = pgTable(
  'shared_films',
  {
    shared: uuid('shared')
      .notNull()
      .references(() => shared.id, { onDelete: 'cascade' }),
    part: integer('part').notNull(),
    film: bytes('film').notNull(),
  },
  (t) => [primaryKey({ columns: [t.shared, t.part] })],
)

/** A link to a talk. Only that it's there: who came and what was said is nowhere. */
export const talkLinks = pgTable(
  'talk_links',
  {
    code: text('code').primaryKey(),
    owner: uuid('owner')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    madeAt: now('made_at'),
    endedAt: when('ended_at'),
  },
  (t) => [
    uniqueIndex('talk_links_open')
      .on(t.owner)
      .where(sql`${t.endedAt} is null`),
  ],
)
