// Changes the database, then checks that every change really ran.
// Drizzle can skip one that was made before the newest one and still say it went well (drizzle-orm issue 5316).
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { env } from '../env.ts'
import { isHalfBack, makeCopy } from '../outside.ts'
import { closeDb, db } from './index.ts'

const FOLDER = join(import.meta.dirname, '../../migrations')

type Journal = { entries: { tag: string }[] }

export async function changeDatabase() {
  await migrate(db(), { migrationsFolder: FOLDER })
  const { entries } = JSON.parse(await readFile(join(FOLDER, 'meta/_journal.json'), 'utf8')) as Journal
  const { rows } = await db().execute<{ hash: string }>(sql`select hash from drizzle.__drizzle_migrations`)
  const ran = new Set(rows.map((row) => row.hash))
  const hashes = await Promise.all(
    entries.map(async ({ tag }) => ({
      tag,
      hash: createHash('sha256')
        .update(await readFile(join(FOLDER, `${tag}.sql`), 'utf8'))
        .digest('hex'),
    })),
  )
  const missed = hashes.filter(({ hash }) => !ran.has(hash)).map(({ tag }) => tag)
  if (missed.length) throw new Error(`The database never got these changes: ${missed.join(', ')}`)
  return entries.length
}

/** Before something changes, there's a copy of how it was. When that can't be made, nothing changes and the old version stays. */
async function copyBefore() {
  const {
    rows: [now],
  } = await db().execute<{ isOurs: boolean }>(sql`select to_regclass('noted') is not null as "isOurs"`)
  if (!env.outside || !now?.isOurs) return
  const { entries } = JSON.parse(await readFile(join(FOLDER, 'meta/_journal.json'), 'utf8')) as Journal
  const {
    rows: [had],
  } = await db().execute<{ many: number }>(sql`select count(*)::int as many from drizzle.__drizzle_migrations`)
  if ((had?.many ?? 0) < entries.length) console.log(`A copy from before: ${(await makeCopy())?.name}`)
}

if (import.meta.main) {
  if (await isHalfBack())
    throw new Error('This database was only half brought back. Run scripts/bring-back.sh on it once more.')
  await copyBefore()
  console.log(`The database has all ${await changeDatabase()} changes.`)
  await closeDb()
}
