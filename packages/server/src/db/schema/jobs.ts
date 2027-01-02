// What somebody asked for, and how far it is.
import type { AppExample, Exchange, JobStands, Job, Step } from '@kakite/core/kept/job'
import type { Ability } from '@kakite/core/deeds/index'
import type { WhichLetter } from '@kakite/core/inbox/thread'
import type { Sweeps } from '@kakite/core/inbox/heap'
import type { Puts } from '@kakite/core/kept/puts'
import type { Writes } from '@kakite/core/kept/writes'
import { sql } from 'drizzle-orm'
import { bigint, boolean, index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { count, now, when } from './kinds.ts'
import { people } from './people.ts'

/** What somebody asked for, how far it is, and what came of it. `heard` is all it knows about it, so whoever picks it up next can go on from here. */
export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').primaryKey(),
    owner: uuid('owner')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    n: bigint('n', { mode: 'number' }).notNull(),
    asked: text('asked').notNull(),
    stands: text('stands').$type<JobStands>().notNull().default('going'),
    steps: jsonb('steps').$type<Step[]>().notNull().default([]),
    /** What a device shows beside the steps: its question, its answer, links, the app it needs. */
    shows: jsonb('shows')
      .$type<
        Pick<
          Job,
          | 'question'
          | 'says'
          | 'links'
          | 'looked'
          | 'remembered'
          | 'isUnchecked'
          | 'isBig'
          | 'opensFrom'
          | 'part'
          | 'rows'
          | 'others'
          | 'next'
          | 'needs'
          | 'wants'
          | 'again'
          | 'movedTo'
        >
      >()
      .notNull()
      .default({}),
    /** Everything they said to it and what it answered, once that's more than one thing. The last one is what it's at now, and its answer is in `shows`. Stays until they delete it. */
    talked: jsonb('talked').$type<Exchange[]>().notNull().default([]),
    /** The whole conversation with the brain, and what it read on the way. Private, and gone after a day. */
    heard: jsonb('heard').$type<Record<string, unknown>[]>().notNull().default([]),
    /** An app's own codes that are too long to be said again without a mistake, by the short names we gave them here. */
    codes: jsonb('codes').$type<Record<string, string>>().notNull().default({}),
    /** They said this meanwhile. It's told to the brain with the next step. */
    saidSince: text('said_since')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** What a device has to do to put something back, by the step it belongs to. */
    undoes: jsonb('undoes')
      .$type<Record<string, { does: Ability; with: Record<string, unknown> }>>()
      .notNull()
      .default({}),
    /** The steps that are being taken back right now. */
    undoing: text('undoing')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Where it was asked: which device, what that can do, and the time there. */
    from: jsonb('from')
      .$type<{
        device: string
        can: string[]
        zone: string
        /** Actions that worked for them lately. They're offered from the start, and stay the same all through the job. */ known: string[]
        /** Those that worked in this one, for the next. */ used?: string[]
        example?: AppExample
        /** How things work on the computer they asked from. */ here?: string[]
        /** What was in front of them when they asked. */ about?: string
        /** And the file of theirs that was. */ file?: string
        /** Somebody's letter that lay open, and this is their answer to it. */ letter?: WhichLetter
        /** Exact words they picked for somebody they know. */ writes?: Writes
        /** Exactly what goes into their calendar. They pressed it. */ puts?: Puts
        /** Which emails are to be put away, many at once. They saw them and pressed it. */ sweeps?: Sweeps
        /** Signed, and read only once. */ signed?: number
        /** What Kakite had written for them right before, which may lie in a box there. It goes when what it read goes. */ typed?: string
        /** The last thing they said to it, by its own name. */ said?: string
        /** The note it began as. That one was counted already. */ note?: string
        /** Something they want again and again, and this is one time of it. */ routine?: string
        /** They don't want this one kept. Nothing is learned from it, and it goes once it's over. */ unkept?: true
        /** Since when it holds what it read, once older things went out of it. */ heardSince?: string
        /** What they gave along when they asked, for where an answer is from. */ saw?: string[]
        /** So many steps there were when they said the newest thing, and so much it had heard. */ began?: {
          steps: number
          heard: number
        }
        /** How much of the answer before it they'd seen signed. */ seen?: number
      }>()
      .notNull(),
    /** It has read something private, or something that others wrote. From then on whatever others will see needs a yes, always, and nothing is looked up or opened at an address that was made up. */
    readOthers: boolean('read_others').notNull().default(false),
    /** What it read is gone. It only knows what they see themselves. */
    forgotten: boolean('forgotten').notNull().default(false),
    rounds: integer('rounds').notNull().default(0),
    micros: count('micros'),
    /** Worked on, without the waiting. */
    tookMs: integer('took_ms').notNull().default(0),
    /** It said it would go on by itself then. */
    wakesAt: when('wakes_at'),
    /** Who is working on it, and until when nobody else may. */
    heldBy: uuid('held_by'),
    heldUntil: when('held_until'),
    gone: boolean('gone').notNull().default(false),
    madeAt: now('made_at'),
    stoodAt: now('stood_at'),
  },
  (t) => [
    uniqueIndex('jobs_owner_n').on(t.owner, t.n),
    index('jobs_open')
      .on(t.stands)
      .where(sql`${t.stands} in ('going', 'waits')`),
    index('jobs_halfway')
      .on(t.heldUntil)
      .where(sql`${t.stands} = 'stopped' and ${t.heldUntil} is not null`),
  ],
)
