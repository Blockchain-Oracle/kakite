import 'server-only'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { dataDir } from './env'

const BUSY_TIMEOUT_MS = 2_000

let connection: DatabaseSync | undefined

export function db(): DatabaseSync {
  if (connection) return connection
  mkdirSync(dataDir(), { recursive: true })
  const opened = new DatabaseSync(join(dataDir(), 'usage.sqlite'), { timeout: BUSY_TIMEOUT_MS })
  opened.exec(`
    pragma journal_mode = wal;
    create table if not exists health (id integer primary key check (id = 1), checked_at integer not null, first_at integer not null) strict;
  `)
  connection = opened
  return opened
}

export function checkDatabase(now = Date.now()) {
  const row = db()
    .prepare(
      `insert into health (id, checked_at, first_at) values (1, :now, :now)
       on conflict (id) do update set checked_at = :now returning checked_at, first_at`,
    )
    .get({ now })
  if (row?.checked_at !== now) throw new Error('database read back a different value')
  return { since: new Date(Number(row.first_at)).toISOString() }
}
