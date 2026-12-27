// Who has used how much signing today. Taken when someone starts, and what they didn't use goes back.
// Everything is counted in seconds that Sign-Speak read: a sentence is read twice, so 10 seconds of signing is 20 here.
import type { DatabaseSync } from 'node:sqlite'

/** Visitors, judges, and our own development and checks, which have no limit. */
export type Pool = 'public' | 'judge' | 'ours'
export type Who = { person: string; address: string; pool: Pool }
export type Refusal = 'your-day-used' | 'day-used' | 'busy'

type Caps = { person: number; address: number; everyone: number }

const NO_LIMIT = Number.MAX_SAFE_INTEGER
export const SECONDS_A_DAY: Record<Pool, Caps> = {
  public: { person: 300, address: 900, everyone: 1_800 },
  judge: { person: 3_600, address: 7_200, everyone: 10_800 },
  ours: { person: NO_LIMIT, address: NO_LIMIT, everyone: NO_LIMIT },
}
/** Listening costs about a cent a minute, so it has its own, much bigger share. What it really uses up is one of the two live places. */
export const HEARING_A_DAY: Record<Pool, Caps> = {
  public: { person: 3_600, address: 7_200, everyone: 14_400 },
  judge: { person: 7_200, address: 14_400, everyone: 28_800 },
  ours: { person: NO_LIMIT, address: NO_LIMIT, everyone: NO_LIMIT },
}
const UNLIMITED: Caps = { person: NO_LIMIT, address: NO_LIMIT, everyone: NO_LIMIT }
/** What the language model does for people. Each sentence counts once, and so does looking at what's in front. Writing costs almost nothing, but not nothing. A web search costs ten times that. */
export type Use = 'writing' | 'finding' | 'speaking' | 'apps'
export const USES_A_DAY: Record<Use, Record<Pool, Caps>> = {
  writing: {
    public: { person: 400, address: 1_200, everyone: 8_000 },
    judge: { person: 2_000, address: 4_000, everyone: 8_000 },
    ours: UNLIMITED,
  },
  finding: {
    public: { person: 20, address: 60, everyone: 300 },
    judge: { person: 100, address: 200, everyone: 400 },
    ours: UNLIMITED,
  },
  /** Answers said aloud in a call. */
  speaking: {
    public: { person: 100, address: 300, everyone: 1_500 },
    judge: { person: 400, address: 800, everyone: 2_000 },
    ours: UNLIMITED,
  },
  /** Each thing asked of a connected app, and each new connection. The whole account has 20,000 a month. */
  apps: {
    public: { person: 80, address: 160, everyone: 350 },
    judge: { person: 150, address: 250, everyone: 250 },
    ours: UNLIMITED,
  },
}
/** Passes got ready but not used yet. More than a page reloaded often, far fewer than a script would like. */
const PASSES_WAITING = { person: 20, address: 60, everyone: NO_LIMIT }
/** Less than this isn't a sentence, so don't let anyone start one. */
const SHORTEST_TURN_S = 10

const DAY_MS = 86_400_000
const KEPT_MS = 31 * DAY_MS

const SCHEMA = `
  create table if not exists settings (name text primary key, value text not null) strict;
  create table if not exists spent (
    id text primary key,
    pool text not null,
    person text not null,
    address text not null,
    at integer not null,
    seconds real not null default 0,
    waiting integer not null default 0,
    job text,
    attempt integer not null default 0
  ) strict;
  create index if not exists spent_at on spent (at);
  create table if not exists heard (
    id text primary key,
    pool text not null,
    person text not null,
    address text not null,
    at integer not null,
    seconds real not null default 0
  ) strict;
  create index if not exists heard_at on heard (at);
  create table if not exists tidied (
    day integer not null,
    who text not null,
    times integer not null,
    primary key (day, who)
  ) strict;
`

/** Days turn over at midnight UTC, the same moment for everyone. */
const dayOf = (now: number) => now - (now % DAY_MS)

const firstOver = (used: Caps, caps: Caps): Refusal | undefined => {
  if (used.person >= caps.person || used.address >= caps.address) return 'your-day-used'
  return used.everyone >= caps.everyone ? 'day-used' : undefined
}

type Kept = { job?: string; attempt: number }
export const readingId = ({ person }: Who, clip: string, reader: string) => `${person}.${clip}.${reader}`
export type Ledger = ReturnType<typeof openLedger>

const least = (used: Caps, caps: Caps) => Math.max(0, Math.min(caps.person - used.person, caps.address - used.address, caps.everyone - used.everyone))

export function openLedger(database: DatabaseSync) {
  database.exec(SCHEMA)
  const forget = database.prepare('delete from spent where at < :before')
  const countIn = (table: 'spent' | 'heard') =>
    database.prepare(`
      select
        coalesce(sum(seconds), 0) as everyone,
        coalesce(sum(seconds) filter (where person = :person), 0) as person,
        coalesce(sum(seconds) filter (where address = :address), 0) as address
      from ${table} where pool = :pool and at >= :from`)
  const count = countIn('spent')
  const countHeard = countIn('heard')
  const forgetHeard = database.prepare('delete from heard where at < :before')
  const writeHeard = database.prepare(`
    insert into heard (id, pool, person, address, at, seconds) values (:id, :pool, :person, :address, :at, 0)
    on conflict (id) do nothing`)
  const setHeard = database.prepare('update heard set seconds = max(seconds, min(:seconds, (:now - at) / 1000.0)) where id = :id and (person = :person or address = :address)')
  const countWaiting = database.prepare(`
    select
      count(*) filter (where person = :person) as person,
      count(*) filter (where address = :address) as address
    from spent where waiting = 1 and pool = :pool and at >= :from`)
  const find = database.prepare('select person, address, seconds, waiting, job, attempt from spent where id = :id')
  const write = database.prepare(`
    insert into spent (id, pool, person, address, at, seconds, waiting)
    values (:id, :pool, :person, :address, :at, :seconds, :waiting)
    on conflict (id) do update set seconds = excluded.seconds, waiting = excluded.waiting`)
  const setSeconds = database.prepare('update spent set seconds = :seconds where id = :id')
  const setJob = database.prepare('update spent set job = :job where id = :id')
  const setFailed = database.prepare('update spent set seconds = 0, job = null, attempt = attempt + 1 where id = :id')
  const addTidy = database.prepare(`
    insert into tidied (day, who, times) values (:day, :who, 1)
    on conflict (day, who) do update set times = times + 1 returning times`)
  const forgetTidies = database.prepare('delete from tidied where day < :before')

  const sumOf = (counter: typeof count, { person, address, pool }: Who, now: number): Caps => {
    const row = counter.get({ person, address, pool, from: dayOf(now) })
    return { person: Number(row?.person), address: Number(row?.address), everyone: Number(row?.everyone) }
  }
  const used = (who: Who, now: number) => sumOf(count, who, now)

  /**
   * Whatever `id` belongs to, but only to the person who started it. On a first visit two questions can go out together,
   * and each comes back with a new cookie, so the same address will do as well: the id itself can't be guessed.
   */
  const mine = (id: string, { person, address }: Who) => {
    const row = find.get({ id })
    return row?.person === person || row?.address === address ? row : undefined
  }

  const leftToday = (who: Who, now: number) => least(used(who, now), SECONDS_A_DAY[who.pool])
  const hearingLeft = (who: Who, now: number) => least(sumOf(countHeard, who, now), HEARING_A_DAY[who.pool])

  /** Why this person can't start a turn right now, if they can't. */
  const refusal = (who: Who, now: number) => {
    const { person, address, everyone } = used(who, now)
    const withATurn = { person: person + SHORTEST_TURN_S, address: address + SHORTEST_TURN_S, everyone: everyone + SHORTEST_TURN_S }
    return firstOver(withATurn, SECONDS_A_DAY[who.pool])
  }

  return {
    /** Everyone's share of today is gone, whoever asks. */
    isUsedUp: (who: Who, now = Date.now()) => used(who, now).everyone + SHORTEST_TURN_S >= SECONDS_A_DAY[who.pool].everyone,
    leftToday,
    hearingLeft,

    /** A call opens its line. It can be all captions, so having no signing left today is no reason to refuse. */
    startCall: (id: string, who: Who, now = Date.now()): Refusal | undefined => {
      const over = firstOver(sumOf(countHeard, who, now), HEARING_A_DAY[who.pool])
      if (over) return over
      write.run({ id, ...who, at: now, seconds: 0, waiting: 0 })
      writeHeard.run({ id, ...who, at: now })
      forgetHeard.run({ before: now - KEPT_MS })
      return undefined
    },

    /** How much the call has used so far: what was heard, and what was signed by either side. Never goes down. */
    countCall: (id: string, who: Who, { heard, read }: { heard: number; read: number }, now = Date.now()) => {
      const row = mine(id, who)
      if (!row) return
      setHeard.run({ id, person: who.person, address: who.address, seconds: heard, now })
      setSeconds.run({ id, seconds: Math.max(Number(row.seconds), read) })
    },

    /** A pass got ready before anyone pressed anything. It costs nothing until it's used. */
    addWaiting: (id: string, who: Who, now = Date.now(), lifetimeMs = DAY_MS): Refusal | undefined => {
      const over = refusal(who, now)
      if (over) return over
      const row = countWaiting.get({ person: who.person, address: who.address, pool: who.pool, from: now - lifetimeMs })
      const waiting = { person: Number(row?.person), address: Number(row?.address), everyone: 0 }
      if (who.pool !== 'ours' && firstOver(waiting, PASSES_WAITING)) return 'busy'
      write.run({ id, ...who, at: now, seconds: 0, waiting: 1 })
      forget.run({ before: now - KEPT_MS })
      return undefined
    },

    /** The pass is being used: take a whole turn now. */
    startTurn: (id: string, who: Who, seconds: number, now = Date.now()): Refusal | 'not-allowed' | undefined => {
      const row = mine(id, who)
      if (!row) return 'not-allowed'
      if (!row.waiting) return undefined // Asked twice.
      const over = refusal(who, now)
      if (over) return over
      write.run({ id, ...who, at: now, seconds: Math.min(seconds, leftToday(who, now)), waiting: 0 })
      return undefined
    },

    /** The turn is over. Only lowers what was taken: nobody is charged more than a turn. */
    endTurn: (id: string, who: Who, seconds: number) => {
      const row = mine(id, who)
      if (row && !row.waiting) setSeconds.run({ id, seconds: Math.min(Math.max(0, seconds), Number(row.seconds)) })
    },

    /**
     * A clip is about to be read. `spare` lets the check of a sentence go a little over,
     * so that a sentence someone was allowed to sign also gets its second reading.
     */
    startReading: (id: string, who: Who, seconds: number, spare = 0, now = Date.now()): Refusal | undefined => {
      const row = mine(id, who)
      if (row?.job) return undefined // The same clip and reader again. Already paid.
      const caps = SECONDS_A_DAY[who.pool]
      const over = firstOver(used(who, now), { person: caps.person + spare, address: caps.address + spare, everyone: caps.everyone + spare })
      if (over) return over
      write.run({ id, ...who, at: now, seconds, waiting: 0 })
      return undefined
    },

    reading: (id: string, who: Who): Kept | undefined => {
      const row = mine(id, who)
      return row && { job: row.job ? String(row.job) : undefined, attempt: Number(row.attempt) }
    },
    keepJob: (id: string, job: string) => void setJob.run({ id, job }),
    readingDone: (id: string, seconds: number) => void setSeconds.run({ id, seconds }),
    /** It cost nothing. The next try is a new job, because the old one would only fail again. */
    readingFailed: (id: string) => void setFailed.run({ id }),

    countUse: (use: Use, { person, address, pool }: Who, now = Date.now()): Refusal | undefined => {
      const day = dayOf(now)
      const add = (who: string) => Number(addTidy.get({ day, who: use === 'writing' ? who : `${use} ${who}` })?.times) - 1
      const times = { person: add(`person ${person}`), address: add(`address ${address}`), everyone: add(`pool ${pool}`) }
      forgetTidies.run({ before: now - KEPT_MS })
      return firstOver(times, USES_A_DAY[use][pool])
    },
  }
}
