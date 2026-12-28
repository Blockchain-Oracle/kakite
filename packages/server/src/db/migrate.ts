// Changes the database, then checks that every change really ran.
// Drizzle can skip one that was made before the newest one and still say it went well (drizzle-orm issue 5316).
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { closeDb, db } from './index.ts'

const FOLDER = join(import.meta.dirname, '../../migrations')

type Journal = { entries: { tag: string }[] }

export async function changeDatabase() {
  await migrate(db(), { migrationsFolder: FOLDER })
  const { entries } = JSON.parse(await readFile(join(FOLDER, 'meta/_journal.json'), 'utf8')) as Journal
  const { rows } = await db().execute<{ hash: string }>(sql`select hash from drizzle.__drizzle_migrations`)
  const ran = new Set(rows.map((row) => row.hash))
  const hashes = await Promise.all(entries.map(async ({ tag }) => ({ tag, hash: createHash('sha256').update(await readFile(join(FOLDER, `${tag}.sql`), 'utf8')).digest('hex') })))
  const missed = hashes.filter(({ hash }) => !ran.has(hash)).map(({ tag }) => tag)
  if (missed.length) throw new Error(`The database never got these changes: ${missed.join(', ')}`)
  return entries.length
}

if (import.meta.main) {
  console.log(`The database has all ${await changeDatabase()} changes.`)
  await closeDb()
}
