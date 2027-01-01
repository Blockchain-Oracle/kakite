import { after, beforeEach } from 'node:test'
import { sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { closeDb, db } from '../src/db/index.ts'
import { changeDatabase } from '../src/db/migrate.ts'
import { people } from '../src/db/schema.ts'

if (!process.env.DATABASE_URL?.endsWith('_test'))
  throw new Error('These checks empty the database, so they only run on one whose name ends in _test')

await changeDatabase()
beforeEach(async () => {
  await db().execute(
    sql`truncate people, codes, asks, used, limits, switches, broke, noted, deleted, given_back, actions cascade`,
  )
})
after(closeDb)

export async function person({ guest = false, email = `${newId()}@example.com` } = {}) {
  const id = newId()
  await db()
    .insert(people)
    .values({ id, name: guest ? 'Guest' : 'Kemi', email, isAnonymous: guest, emailVerified: !guest })
  return { id, guest }
}
