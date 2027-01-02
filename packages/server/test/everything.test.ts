// Somebody with something in every table. Their copy has all of it, and when they delete everything, nothing of it is left anywhere.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import {
  accounts,
  cards,
  codes,
  connected,
  fileBytes,
  files,
  jobs,
  joined,
  putAway,
  sessions,
  shared,
  sharedFilms,
  talkLinks,
  things,
  unlearned,
  used,
} from '../src/db/schema.ts'
import { itBroke } from '../src/broke.ts'
import { copyOf, everythingOf } from '../src/copy-of.ts'
import { deleteEverything } from '../src/people.ts'
import { person } from './setup.ts'

/** Each has a word of its own, so it can be found again. */
const word = (table: string) => `word-of-${table}`
const HOUR_MS = 3_600_000
/** Nobody's: what an action does, what's switched off, how much there is of something. */
const NOBODYS = ['actions', 'limits', 'switches', 'noted', 'broke', 'asks', 'gone_since']

async function fill(owner: string, email: string) {
  const now = new Date(),
    file = newId(),
    twin = newId(),
    link = newId(),
    job = newId()
  await db()
    .insert(things)
    .values({ id: newId(), owner, kind: 'note', words: word('things'), body: {}, n: 1, madeAt: now })
  await db()
    .insert(things)
    .values({
      id: newId(),
      owner,
      kind: 'talk',
      words: 'With: Maya/Zoe',
      body: { lines: word('talks') } as never,
      n: 7,
      madeAt: now,
    })
  // What a browser calls the second one of the same name. The number we'd give is taken already.
  await db()
    .insert(files)
    .values({
      id: newId(),
      owner,
      n: 8,
      name: `${word('files')} (2)`,
      kind: 'pdf',
      size: 3,
      asked: 'x',
      job: newId(),
      step: 'x',
    })
  await db()
    .insert(cards)
    .values({ id: newId(), owner, n: 2, way: 'app', does: 'Send', to: [], words: word('cards'), print: 'x' })
  await db()
    .insert(jobs)
    .values({
      id: job,
      owner,
      n: 3,
      asked: word('jobs'),
      heard: [{ read: word('jobs') }],
      from: { device: 'd', can: [], zone: 'UTC', known: [] },
    })
  await db()
    .insert(putAway)
    .values({ job, at: newId(), n: 0, ids: [word('put_away')] })
  await db()
    .insert(files)
    .values({ id: file, owner, n: 4, name: word('files'), kind: 'pdf', size: 3, asked: 'x', job: newId(), step: 'x' })
  await db()
    .insert(files)
    .values({ id: twin, owner, n: 6, name: word('files'), kind: 'pdf', size: 3, asked: 'x', job: newId(), step: 'x' })
  await db()
    .insert(fileBytes)
    .values([file, twin].map((id) => ({ id, whole: Buffer.from(word('file_bytes')) })))
  await db()
    .insert(connected)
    .values({ id: newId(), owner, n: 5, app: 'gmail', name: word('connected'), there: newId(), stands: 'works' })
  await db()
    .insert(shared)
    .values({ id: link, owner, code: word('shared'), signer: 'one', parts: [] })
  await db()
    .insert(sharedFilms)
    .values({ shared: link, part: 0, film: Buffer.from(word('shared_films')) })
  await db()
    .insert(talkLinks)
    .values({ code: word('talk_links'), owner })
  await db()
    .insert(sessions)
    .values({
      id: newId(),
      userId: owner,
      token: newId(),
      expiresAt: new Date(now.getTime() + HOUR_MS),
      userAgent: word('sessions'),
    })
  await db()
    .insert(accounts)
    .values({ id: newId(), userId: owner, providerId: word('accounts'), accountId: owner })
  await db()
    .insert(joined)
    .values({ person: newId(), email: word('joined'), now: owner })
  await db()
    .insert(codes)
    .values({
      id: newId(),
      identifier: `sign-in-otp-${email}`,
      value: 'x',
      expiresAt: new Date(now.getTime() + HOUR_MS),
    })
  await db()
    .insert(used)
    .values({ id: newId(), person: owner, service: word('used'), use: 'signing', amount: 7 })
  await db()
    .insert(unlearned)
    .values({ owner, mark: word('unlearned') })
  await itBroke('kakite', 'something')
}
/** Every table, with every row as words. A new table that nobody thought of here is found by itself. */
async function allRows() {
  const { rows } = await db().execute<{ name: string }>(
    sql`select tablename as name from pg_tables where schemaname = 'public' order by 1`,
  )
  return Object.fromEntries(
    await Promise.all(
      rows.map(
        async ({ name }) =>
          [
            name,
            (
              await db().execute<{ row: string }>(
                sql`select ${sql.identifier(name)}::text as row from ${sql.identifier(name)}`,
              )
            ).rows.map(({ row }) => row),
          ] as const,
      ),
    ),
  )
}

test('a copy has something from every table, and deleting leaves only a bare number', async () => {
  const email = 'kemi_100%@example.com',
    kemi = await person({ email }),
    other = await person({ email: 'kemix1000@example.com' })
  await fill(kemi.id, email)
  await db().insert(things).values({
    id: newId(),
    owner: other.id,
    kind: 'note',
    words: 'somebody else’s',
    body: {},
    n: 1,
    madeAt: new Date(),
  })
  await db()
    .insert(codes)
    .values({ id: newId(), identifier: 'sign-in-otp-kemix1000@example.com', value: 'x', expiresAt: new Date() })
  const before = await allRows(),
    theirs = Object.keys(before).filter((name) => !NOBODYS.includes(name) && !['deleted', 'given_back'].includes(name))
  for (const name of theirs)
    assert.ok(before[name]!.length, `nothing in ${name}, so this check doesn’t say anything about it`)

  // It's one folder, and any computer can open it.
  const folder = await mkdtemp(join(tmpdir(), 'kakite-zip-')),
    zip = join(folder, 'kakite.zip')
  await writeFile(zip, await copyOf(kemi.id))
  assert.match(execFileSync('unzip', ['-t', zip]).toString(), /No errors detected/)
  const inIt = (name: string) => execFileSync('unzip', ['-p', zip, name]).toString()
  assert.deepEqual(
    [inIt('files/word-of-files.pdf'), inIt('files/word-of-files (3).pdf'), inIt(`signed/${word('shared')}-1.mp4`)],
    [word('file_bytes'), word('file_bytes'), word('shared_films')],
  )
  // A kept talk, and what it read for a job, are files of their own.
  const names = execFileSync('unzip', ['-Z1', zip]).toString().split('\n').filter(Boolean)
  assert.equal(new Set(names).size, names.length)
  for (const [where, has] of [
    ['talks/', word('talks')],
    ['read/', word('jobs')],
  ] as const) {
    const name = names.find((one) => one.startsWith(where))
    assert.ok(name && !name.slice(where.length).includes('/') && inIt(name).includes(has), `${where} ${name}`)
  }
  await rm(folder, { recursive: true })
  // A file that can't be read isn't the same as one that's gone. A copy with a hole in it would look fine.
  await db().execute(sql`alter table file_bytes rename to file_bytes_away`)
  try {
    await assert.rejects(async () => new Response(await copyOf(kemi.id)).arrayBuffer())
  } finally {
    await db().execute(sql`alter table file_bytes_away rename to file_bytes`)
  }

  const copy = JSON.stringify((await everythingOf(kemi.id)).words)
  // What's in the files stands beside it, and a code to sign in is of no use to anybody.
  for (const name of theirs)
    if (!['people', 'codes', 'file_bytes', 'shared_films', 'unlearned'].includes(name))
      assert.ok(copy.includes(word(name)), `${name} isn’t in the copy`)
  assert.ok(copy.includes(email) && !copy.includes('somebody else'))
  // What they made it forget is only a number in there: nobody can read any more what it was.
  assert.ok(copy.includes('"neverLearnedAgain":1') && !copy.includes(word('unlearned')))

  await deleteEverything(kemi.id)
  const after = await allRows(),
    left = Object.entries(after).flatMap(([name, rows]) =>
      rows
        .filter(
          (row) =>
            row.includes(kemi.id) ||
            row.includes(email) ||
            (row.includes('word-of-') && !['used', 'given_back'].includes(name)),
        )
        .map(() => name),
    )
  // One for them, and one for the account that was put together with theirs.
  assert.deepEqual(left, ['deleted'])
  assert.ok(after.deleted!.some((row) => row.includes(before.joined![0]!.slice(1, 37))))
  // What was used stays as a number that belongs to nobody. The other person still has all of theirs.
  assert.match(after.used!.join(), /word-of-used/)
  assert.equal(after.things!.length, 1)
  assert.equal(after.codes!.length, 1)
  // Twice is no trouble.
  await deleteEverything(kemi.id)
})
