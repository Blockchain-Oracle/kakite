// Which emails a job put away, so that exactly those can be brought back. Written down before anything is moved: whatever happens in between, nothing is ever moved that nobody can find again.
import { boolean, integer, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core'
import { jobs } from './jobs.ts'

export const putAway = pgTable(
  'put_away',
  {
    job: uuid('job')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    /** In which of their connected apps. */ at: uuid('at').notNull(),
    /** They go a few hundred at a time. */ n: integer('n').notNull(),
    /** What that app calls them. */ ids: text('ids').array().notNull(),
    went: boolean('went').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.job, t.at, t.n] })],
)
