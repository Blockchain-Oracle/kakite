import type { AppExample } from '@kakite/core/jobs'
import type { AppStands, MayDo } from '@kakite/core/apps'
import type { AnAnswer, Detail, Reader, Stands } from '@kakite/core/cards'
import type { Ability } from '@kakite/core/abilities'
import type { Exchange, JobStands, Job, Step } from '@kakite/core/jobs'
import type { Part } from '@kakite/core/signing/to-sign'
import type { Signer, SomeWays } from '@kakite/core/ways'
import { sql } from 'drizzle-orm'
import type { Draft } from '../drafts.ts'
import {
  bigint,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

const when = (name: string) => timestamp(name, { withTimezone: true })
const now = (name: string) => when(name).notNull().defaultNow()
const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' })
const count = (name: string) => bigint(name, { mode: 'number' }).notNull().default(0)

/* ---------- people, and how they come back. Better Auth reads and writes these four ---------- */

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

/* ---------- what people have ---------- */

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
  (t) => [uniqueIndex('things_owner_n').on(t.owner, t.n)],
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
    /** The answers they can pick from, the one on the card too. Nobody else sees them, so they're not in `print`, and they go as soon as one of them went. */
    answers: jsonb('answers').$type<AnAnswer[]>().notNull().default([]),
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
        known: string[]
        example?: AppExample
        /** How things work on the computer they asked from. */ here?: string[]
        /** What was in front of them when they asked. */ about?: string
        /** Signed, and read only once. */ signed?: number
        /** What Kakite had written for them right before, which may lie in a box there. It goes when what it read goes. */ typed?: string
        /** The last thing they said to it, by its own name. */ said?: string
        /** The note it began as. That one was counted already. */ note?: string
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

/* ---------- running it: what's used, what's switched off, what broke. Never anybody's words ---------- */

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
