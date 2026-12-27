// What each browser has connected. Kept: which app, whose it is there, and when. Never anything out of it.
import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '@app/core/i18n'

/** One try at signing in. Each has a user of its own at Composio, so one permission can never be taken for another. */
export type Connection = {
  /** Their name for the permission. */
  account: string
  /** The browser it belongs to, as a code. */
  person: string
  /** The app, by its name in the catalogue. */
  app: string
  user: string
  /** Where our actions run: in this one app, and nothing that deletes. */
  session: string
  language: Language
  whose: string
  at: number
  usedAt: number
}

const DAY_MS = 86_400_000
/** Signing in takes a minute. After this nobody is still at it. */
const WAITS_MS = 60 * 60_000
/** As long as the cookie lives that it belongs to. */
const UNUSED_MS = 60 * DAY_MS

const SCHEMA = `
  create table if not exists connection (
    account text primary key,
    person text not null,
    app text not null,
    user text not null,
    session text not null,
    language text not null,
    whose text not null default '',
    pass text,
    at integer not null,
    used_at integer not null
  ) strict;
  create index if not exists connection_person on connection (person);
`
const FIELDS = 'account, person, app, user, session, language, whose, at, used_at as usedAt'

const asConnection = (row: unknown) => (row === undefined ? undefined : ({ ...(row as Connection) }))

export type Connections = ReturnType<typeof openConnections>

export function openConnections(database: DatabaseSync) {
  database.exec(SCHEMA)
  const add = database.prepare(`
    insert into connection (account, person, app, user, session, language, pass, at, used_at)
    values (:account, :person, :app, :user, :session, :language, :pass, :at, :at)`)
  const take = database.prepare(`update connection set pass = null, used_at = 0 where pass = :pass and at >= :from returning ${FIELDS}`)
  // Used at "0" and without a pass: it came back, and isn't settled yet. Nobody can use it, and it can't come back again.
  const wait = database.prepare('update connection set pass = :pass where account = :account and pass is null and used_at = 0')
  const settle = database.prepare('update connection set whose = :whose, used_at = :now where account = :account and pass is null')
  const of = database.prepare(`select ${FIELDS} from connection where person = :person and pass is null and used_at > 0 order by at desc`)
  const used = database.prepare('update connection set used_at = :now where account = :account')
  const remove = database.prepare('delete from connection where account = :account')
  const stale = database.prepare(`
    select account from connection
    where (pass is not null and at < :waited) or (used_at = 0 and at < :waited) or (used_at > 0 and pass is null and used_at < :unused)`)

  return {
    /** They were sent to sign in. It counts for nothing until they're back. */
    wait: (one: Omit<Connection, 'whose' | 'usedAt'>, pass: string) => void add.run({ ...one, pass }),
    /** They're back, with the pass only that return address had. It works once, whatever comes of it. */
    comeBack: (pass: string, now = Date.now()) => asConnection(take.get({ pass, from: now - WAITS_MS })),
    /** It came back in another place than it was asked from, so it waits once more, under a new pass. */
    waitAgain: (account: string, pass: string) => void wait.run({ account, pass }),
    settle: (account: string, whose: string, now = Date.now()) => void settle.run({ account, whose, now }),
    of: (person: string): Connection[] => of.all({ person }).flatMap((row) => asConnection(row) ?? []),
    used: (account: string, now = Date.now()) => void used.run({ account, now }),
    remove: (account: string) => void remove.run({ account }),
    /** Never finished, or not used for as long as its cookie lives. */
    stale: (now = Date.now()) => stale.all({ waited: now - WAITS_MS, unused: now - UNUSED_MS }).map(({ account }) => String(account)),
  }
}
