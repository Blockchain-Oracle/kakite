// Files that were made for them or attached to something in an app of theirs.
import { bigint, boolean, index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { bytes, now, when } from './kinds.ts'
import { people } from './people.ts'

/** A file that was made for them, or that was attached to something in an app of theirs. Its bytes lie beside it, so a list never carries them along. */
export const files = pgTable(
  'files',
  {
    id: uuid('id').primaryKey(),
    owner: uuid('owner')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    n: bigint('n', { mode: 'number' }).notNull(),
    name: text('name').notNull(),
    kind: text('kind').notNull(),
    size: integer('size').notNull(),
    asked: text('asked').notNull(),
    /** What they didn't say, so it stands open in there. */
    open: jsonb('open').$type<string[]>().notNull().default([]),
    /** What it was made in. The job can be deleted, and the file stays. */
    job: uuid('job').notNull(),
    step: text('step').notNull(),
    /** From one, among those they can pick from. */
    number: integer('number'),
    picked: boolean('picked').notNull().default(false),
    /** The one it took the place of. */
    before: uuid('before'),
    wide: integer('wide'),
    high: integer('high'),
    prints: boolean('prints').notNull().default(false),
    /** How many it has, when a device of theirs has drawn the first one. */
    pages: integer('pages'),
    /** The app it was attached in. */
    outOf: text('out_of'),
    /** Then it goes away by itself, unless they keep it. */
    until: when('until'),
    gone: boolean('gone').notNull().default(false),
    goneAt: when('gone_at'),
    madeAt: now('made_at'),
  },
  (t) => [uniqueIndex('files_owner_n').on(t.owner, t.n), index('files_job').on(t.job)],
)
/** Only `files.ts` reads this. */
export const fileBytes = pgTable('file_bytes', {
  id: uuid('id')
    .primaryKey()
    .references(() => files.id, { onDelete: 'cascade' }),
  whole: bytes('whole').notNull(),
  picture: bytes('picture'),
  print: bytes('print'),
})
