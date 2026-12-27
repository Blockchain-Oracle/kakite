import 'server-only'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { type Connections, openConnections } from './connected/connections'
import { openPressed, type Pressed } from './connected/pressed'
import { dataDir } from './env'
import { type Ledger, openLedger } from './ledger'

const BUSY_TIMEOUT_MS = 2_000

let opened: { database: DatabaseSync; ledger: Ledger; connections: Connections; pressed: Pressed } | undefined

function open() {
  if (opened) return opened
  mkdirSync(dataDir(), { recursive: true })
  const database = new DatabaseSync(join(dataDir(), 'usage.sqlite'), { timeout: BUSY_TIMEOUT_MS })
  database.exec(`
    pragma journal_mode = wal;
    create table if not exists health (id integer primary key check (id = 1), checked_at integer not null, first_at integer not null) strict;
  `)
  return (opened = { database, ledger: openLedger(database), connections: openConnections(database), pressed: openPressed(database) })
}

export const ledger = () => open().ledger
export const connections = () => open().connections
export const pressed = () => open().pressed

const settings = new Map<string, string>()

/** Something the server decides once and keeps. */
export function setting(name: string, make: () => string): string {
  const kept = settings.get(name)
  if (kept) return kept
  const { database } = open()
  database.prepare('insert into settings (name, value) values (:name, :value) on conflict (name) do nothing').run({ name, value: make() })
  const value = String(database.prepare('select value from settings where name = :name').get({ name })?.value)
  settings.set(name, value)
  return value
}

export function checkDatabase(now = Date.now()) {
  const row = open()
    .database.prepare(
      `insert into health (id, checked_at, first_at) values (1, :now, :now)
       on conflict (id) do update set checked_at = :now returning checked_at, first_at`,
    )
    .get({ now })
  if (row?.checked_at !== now) throw new Error('database read back a different value')
  return { since: new Date(Number(row.first_at)).toISOString() }
}
