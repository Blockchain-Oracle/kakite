// A copy is only good when it can be brought back. So one is made, locked, put away, brought back into an empty database, and looked at.
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { promisify } from 'node:util'
import { eq, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { whatBroke } from '../src/broke.ts'
import { db } from '../src/db/index.ts'
import {
  cards,
  connected,
  deleted,
  fileBytes,
  files as made,
  jobs,
  noted,
  people,
  sessions,
  shared,
  sharedFilms,
  talkLinks,
  things,
} from '../src/db/schema.ts'
import { appsOf } from '../src/connected.ts'
import { cardsOf } from '../src/cards.ts'
import { filesOf } from '../src/files.ts'
import { jobsOf } from '../src/jobs.ts'
import { copyAtNight, keepOutside, makeCopy } from '../src/outside.ts'
import { share } from '../src/shared.ts'
import { deleteEverything } from '../src/people.ts'
import { notedAs } from '../src/tell.ts'
import { thingsOf } from '../src/things.ts'
import { person } from './setup.ts'

const has = (what: string) => {
  try {
    execFileSync(what, ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const skip = ['pg_dump', 'pg_restore', 'psql', 'age', 'age-keygen'].every(has)
  ? false
  : 'pg_dump or age isn’t on this computer'
const HOUR_MS = 3_600_000,
  run = promisify(execFile)

/** R2, as far as Kakite uses it. */
const files = new Map<string, Buffer>()
let isBroken = false
const box = createServer(async (asked, answer) => {
  const { pathname, searchParams } = new URL(asked.url!, 'http://box'),
    name = decodeURIComponent(pathname.slice('/box/'.length)),
    sent: Buffer[] = []
  for await (const some of asked) sent.push(some as Buffer)
  if (isBroken || !asked.headers.authorization) return answer.writeHead(403).end()
  if (searchParams.has('list-type'))
    return answer.end(
      [...files.keys()]
        .filter((key) => key.startsWith(searchParams.get('prefix')!))
        .toSorted()
        .map((key) => `<Contents><Key>${key}</Key></Contents>`)
        .join(''),
    )
  if (asked.method === 'PUT') {
    files.set(name, Buffer.concat(sent))
    return answer.end()
  }
  const file = files.get(name)
  if (!file) return answer.writeHead(404).end()
  answer.setHeader('content-length', file.length)
  answer.setHeader('etag', `"${createHash('md5').update(file).digest('hex')}"`)
  answer.end(asked.method === 'HEAD' ? undefined : file)
})
let key = ''
before(async () => {
  if (skip) return
  key = execFileSync('age-keygen', { stdio: ['ignore', 'pipe', 'ignore'] }).toString()
  await new Promise<void>((done) => {
    box.listen(0, '127.0.0.1', done)
  })
  Object.assign(process.env, {
    R2_ADDRESS: `http://127.0.0.1:${(box.address() as AddressInfo).port}`,
    R2_BOX: 'box',
    R2_ACCESS_KEY_ID: 'one',
    R2_SECRET_ACCESS_KEY: 'two',
    COPY_LOCK: key.match(/age1\w+/)![0],
  })
})
after(() => {
  box.close()
})

test(
  'a copy comes back whole, nothing from the past happens again, and what was deleted since stays deleted',
  { skip },
  async () => {
    const kemi = await person(),
      guest = await person({ guest: true }),
      left = await person(),
      now = new Date(),
      [milk, secret, card, job] = [newId(), newId(), newId(), newId()] as const
    await db()
      .insert(things)
      .values(
        [milk, secret].map((id, i) => ({
          id,
          owner: kemi.id,
          kind: 'note',
          words: i ? 'My secret' : 'Milk',
          body: {},
          n: i + 1,
          madeAt: now,
        })),
      )
    await db().insert(cards).values({
      id: card,
      owner: kemi.id,
      n: 3,
      way: 'app',
      does: 'Send',
      to: [],
      words: 'I’ll be late',
      print: 'x',
      stands: 'counting',
      leavesAt: now,
    })
    await db()
      .insert(jobs)
      .values({
        id: job,
        owner: kemi.id,
        n: 4,
        asked: 'Find me a table',
        from: { device: 'd', can: [], zone: 'UTC', known: [] },
      })
    await db().update(people).set({ n: 4 }).where(eq(people.id, kemi.id))
    await db().insert(talkLinks).values({ code: 'one-two-three', owner: kemi.id })
    for (const { id } of [kemi, guest])
      await db()
        .insert(sessions)
        .values({ id: newId(), userId: id, token: id, expiresAt: new Date(now.getTime() + HOUR_MS) })
    await keepOutside()
    await makeCopy(now)
    const copy = [...files.keys()].find((name) => name.startsWith('copies/'))!
    assert.ok(!files.get(copy)!.includes('late'))

    // After it was made, one person deletes everything, and another one a note. A second one is deleted and put back.
    await deleteEverything(left.id)
    const mark = newId(),
      change = {
        id: secret,
        mark,
        saw: [secret],
        kind: 'note' as const,
        words: '',
        body: {},
        madeAt: now.toISOString(),
        gone: true,
      }
    await thingsOf(kemi.id).save([change])
    await keepOutside()

    const into = 'kakite_back_test',
      its = new URL(process.env.DATABASE_URL!)
    its.pathname = `/${into}`
    await db().execute(sql.raw(`drop database if exists ${into} with (force)`))
    await db().execute(sql.raw(`create database ${into}`))
    const back = () =>
        run(new URL('../../../scripts/bring-back.sh', import.meta.url).pathname, [String(its)], {
          env: { ...process.env, KAKITE_COPY_KEY: key },
        }),
      ask = (what: string) =>
        execFileSync('psql', [String(its), '-Atc', what])
          .toString()
          .trim()
    try {
      const { stdout } = await back()
      assert.match(stdout, /people who deleted everything: 1/)
      assert.equal(ask(`select stands from cards where id = '${card}'`), 'unsure')
      assert.equal(ask(`select stands from jobs where id = '${job}'`), 'stopped')
      assert.equal(ask('select count(*) from people'), '2')
      assert.equal(ask(`select string_agg(person::text, ',') from sessions`), guest.id)
      assert.equal(ask('select count(*) from talk_links where ended_at is null'), '0')
      assert.equal(ask("select count(*) from things where words = 'My secret'"), '0')
      // Every device asks for what's after the last thing it knows, and gets all of it.
      assert.equal(ask(`select count(*) from things where owner = '${kemi.id}' and n > 5`), '2')
      assert.equal(
        ask(
          `select count(*) from people p where id = '${kemi.id}' and n >= (select max(n) from things where owner = p.id)`,
        ),
        '1',
      )
      // Never over something that's there.
      await assert.rejects(back())
      // Without the list of what was deleted, nobody gets in.
      await db().execute(sql.raw(`drop database ${into} with (force)`))
      await db().execute(sql.raw(`create database ${into}`))
      for (const name of files.keys()) if (name.startsWith('gone/')) files.delete(name)
      await assert.rejects(back())
    } finally {
      await db().execute(sql.raw(`drop database if exists ${into} with (force)`))
    }
  },
)
/** Brings the newest copy back into a new database, and asks that one. */
async function backInto(into: string, look: (ask: (what: string) => string, address: string) => Promise<void>) {
  const its = new URL(process.env.DATABASE_URL!)
  its.pathname = `/${into}`
  await db().execute(sql.raw(`drop database if exists ${into} with (force)`))
  await db().execute(sql.raw(`create database ${into}`))
  try {
    await run(new URL('../../../scripts/bring-back.sh', import.meta.url).pathname, [String(its)], {
      env: { ...process.env, KAKITE_COPY_KEY: key },
    })
    await look(
      (what) =>
        execFileSync('psql', [String(its), '-Atc', what])
          .toString()
          .trim(),
      String(its),
    )
  } finally {
    await db().execute(sql.raw(`drop database if exists ${into} with (force)`))
  }
}

test(
  'everything they threw away since goes the way it went the first time, and stays gone the second time too',
  { skip },
  async () => {
    files.clear()
    const kemi = await person(),
      left = await person(),
      now = new Date(),
      MONTH_AGO = new Date(now.getTime() - 30 * 24 * HOUR_MS),
      word = 'a-secret-word'
    const [job, letter, tried, file, link, gmail, slack, note] = Array.from({ length: 8 }, () => newId()) as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ]
    await db()
      .insert(jobs)
      .values({
        id: job,
        owner: kemi.id,
        n: 1,
        asked: word,
        stands: 'done',
        stoodAt: MONTH_AGO,
        from: { device: 'd', can: [], zone: 'UTC', known: [], typed: word } as typeof jobs.$inferInsert.from,
      })
    await db()
      .insert(cards)
      .values(
        [letter, tried].map((id, i) => ({
          id,
          owner: kemi.id,
          n: 2 + i,
          way: 'app',
          does: 'Send',
          to: [],
          words: i ? 'I’m late' : word,
          print: id,
          stands: i ? ('not-sent' as const) : ('waiting' as const),
        })),
      )
    await db()
      .insert(made)
      .values({ id: file, owner: kemi.id, n: 4, name: word, kind: 'pdf', size: 3, asked: word, job, step: 'x' })
    await db()
      .insert(fileBytes)
      .values({ id: file, whole: Buffer.from(word) })
    await db().insert(shared).values({ id: link, owner: kemi.id, code: 'a-code', signer: 'one', parts: [], of: word })
    await db()
      .insert(sharedFilms)
      .values({ shared: link, part: 0, film: Buffer.from(word) })
    await db()
      .insert(connected)
      .values(
        [gmail, slack].map((id, i) => ({
          id,
          owner: kemi.id,
          n: 5 + i,
          app: i ? 'slack' : 'gmail',
          name: 'x',
          who: i ? 'kemi' : word,
          there: newId(),
          stands: 'works' as const,
        })),
      )
    await db()
      .insert(things)
      .values({ id: note, owner: kemi.id, kind: 'note', words: word, body: {}, n: 7, madeAt: now, marks: [note] })
    await db().update(people).set({ n: 7 }).where(eq(people.id, kemi.id))
    await makeCopy(now)

    await jobsOf(kemi.id).do({ do: 'drop', id: job })
    await cardsOf(kemi.id).do({ do: 'drop', id: letter })
    await filesOf(kemi.id).do({ do: 'drop', id: file })
    await share({ id: kemi.id, guest: false }, { do: 'take back', id: link })
    await appsOf(kemi.id).do({ do: 'off', id: gmail, forget: true })
    await appsOf(kemi.id).do({ do: 'off', id: slack, forget: false })
    await thingsOf(kemi.id).save([
      {
        id: note,
        mark: newId(),
        saw: [note],
        kind: 'note',
        words: '',
        body: {},
        madeAt: now.toISOString(),
        gone: true,
      },
    ])
    await deleteEverything(left.id)
    await keepOutside()

    const looksGone = async (ask: (what: string) => string, address: string) => {
      for (const name of ask("select tablename from pg_tables where schemaname = 'public'").split('\n'))
        for (const bare of [word, Buffer.from(word).toString('hex')])
          assert.equal(ask(`select count(*) from ${name} t where t::text like '%${bare}%'`), '0', name)
      // One that didn't go may have gone since, so nobody can press "Send again" without being told.
      assert.equal(ask(`select stands from cards where id = '${tried}'`), 'unsure')
      assert.equal(
        ask(`select string_agg(app || ' ' || stands || ' ' || gone, ', ' order by app) from connected`),
        'gmail off true, slack off false',
      )
      assert.equal(ask(`select count(*) from deleted where person = '${left.id}'`), '1')
      // A phone that was away changes the note it still has. It was made without knowing, so deleted stays deleted.
      const late = {
        id: note,
        mark: newId(),
        saw: [note],
        kind: 'note',
        words: word,
        body: {},
        madeAt: now.toISOString(),
        gone: false,
      }
      await run(
        'node',
        [
          '--input-type=module',
          '-e',
          `const { thingsOf } = await import('${new URL('../src/things.ts', import.meta.url)}'), { closeDb } = await import('${new URL('../src/db/index.ts', import.meta.url)}'); await thingsOf('${kemi.id}').save([${JSON.stringify(late)}]); await closeDb()`,
        ],
        { env: { ...process.env, DATABASE_URL: address } },
      )
      assert.equal(ask(`select gone from things where id = '${note}'`), 't')
    }
    await backInto('kakite_back_test', async (ask, address) => {
      await looksGone(ask, address)
      // This one is the real one from now on, and it writes its own list.
      await run(
        'node',
        [
          '--input-type=module',
          '-e',
          `const { keepOutside } = await import('${new URL('../src/outside.ts', import.meta.url)}'), { closeDb } = await import('${new URL('../src/db/index.ts', import.meta.url)}'); await keepOutside(); await closeDb()`,
        ],
        { env: { ...process.env, DATABASE_URL: address } },
      )
    })
    await backInto('kakite_back_test', looksGone)

    // Half a list is no list, and a copy from before the list begins isn't brought back.
    const list = [...files.keys()].find((name) => name.startsWith('gone/'))!,
      whole = files.get(list)!
    files.set(list, Buffer.from(whole.toString().split('\n').slice(1).join('\n')))
    await assert.rejects(
      backInto('kakite_back_test', async () => {}),
      /isn’t whole/,
    )
    files.set(list, whole)
    const [copy] = [...files.keys()].filter((name) => name.startsWith('copies/'))
    files.set('copies/2026-01-02T01-00-00-000Z.age', files.get(copy!)!)
    files.delete(copy!)
    await assert.rejects(
      backInto('kakite_back_test', async () => {}),
      /older than/,
    )
  },
)

/** Something of ours, done on that database. */
const there = (address: string, does: string) =>
  run(
    'node',
    [
      '--input-type=module',
      '-e',
      `const all = Object.assign({}, ...(await Promise.all(['things', 'outside', 'agent/clean-up'].map((name) => import('${new URL('../src/', import.meta.url)}' + name + '.ts'))))), { closeDb } = await import('${new URL('../src/db/index.ts', import.meta.url)}'); await all.${does}; await closeDb()`,
    ],
    { env: { ...process.env, DATABASE_URL: address } },
  )

test(
  'what the copy never knew stays deleted too, and nothing they had allowed goes on by itself',
  { skip },
  async () => {
    files.clear()
    const kemi = await person(),
      now = new Date(),
      [stuck, app, late] = [newId(), newId(), newId()] as const,
      its = { kind: 'note' as const, body: {}, madeAt: now.toISOString() }
    const calls = [{ type: 'function_call', call_id: 'one', name: 'TODOIST_CREATE_TASK', arguments: '{}' }]
    await db()
      .insert(jobs)
      .values({
        id: stuck,
        owner: kemi.id,
        n: 1,
        asked: 'Put milk on my list',
        stands: 'stuck',
        heard: calls,
        from: { device: 'd', can: [], zone: 'UTC', known: [] },
      })
    await db()
      .insert(connected)
      .values({
        id: app,
        owner: kemi.id,
        n: 2,
        app: 'gmail',
        name: 'Gmail',
        there: newId(),
        stands: 'works',
        may: { others: 'always', mine: 'always' },
        trusts: { LOOKS: 'x' },
      })
    await db()
      .update(people)
      .set({ n: 2, ways: { apps: { reads: 'always', mine: 'always', others: 'always', gone: 'never' } } as never })
      .where(eq(people.id, kemi.id))
    await makeCopy(now)
    // Made since, and deleted on their computer. Their phone still has it.
    await thingsOf(kemi.id).save([{ id: late, mark: late, saw: [], words: 'Call the bank', gone: false, ...its }])
    await thingsOf(kemi.id).save([{ id: late, mark: newId(), saw: [late], words: '', gone: true, ...its }])
    await keepOutside()
    const inWords = { id: late, mark: newId(), saw: [late], words: 'Call the bank tomorrow', gone: false, ...its }

    await backInto('kakite_back_test', async (ask, address) => {
      assert.equal(ask(`select what from gone_since where id = '${late}'`), 'things')
      await there(address, `thingsOf('${kemi.id}').save([${JSON.stringify(inWords)}])`)
      assert.equal(ask(`select gone || ' ' || (words = '') from things where id = '${late}'`), 'true true')
      // "Try again" would do over what may have been done since.
      await there(address, 'askAfterStopped()')
      assert.equal(
        ask(`select stands || ' ' || (heard::text like '%nobody knows%') from jobs where id = '${stuck}'`),
        'stopped true',
      )
      assert.equal(
        ask(`select may ->> 'others' || ' ' || (may ->> 'mine') || ' ' || trusts::text from connected`),
        'ask always {}',
      )
      assert.equal(
        ask(`select ways -> 'apps' ->> 'others' || ' ' || (ways -> 'apps' ->> 'gone') from people`),
        'ask never',
      )

      // It broke off before that was done. Nothing is listed or copied from it, and the same command does the rest.
      ask(`insert into noted (name) values ('half back')`)
      const [list, whole] = [...files].find(([name]) => name.startsWith('gone/'))!
      await assert.rejects(there(address, 'keepOutside({ always: true })'), /half back/)
      await assert.rejects(there(address, 'makeCopy()'), /half back/)
      assert.equal(files.get(list), whole)
      const { stdout } = await run(new URL('../../../scripts/bring-back.sh', import.meta.url).pathname, [address], {
        env: { ...process.env, KAKITE_COPY_KEY: key },
      })
      assert.match(stdout, /half back already/)
      // Now it writes the list, and what the copy never knew is still on it.
      await there(address, 'keepOutside({ always: true })')
      assert.match(files.get(list)!.toString(), new RegExp(`^things ${late}$`, 'm'))
    })

    // Without the list nothing goes in at all, so it can be tried again on the same database.
    for (const name of files.keys()) if (name.startsWith('gone/')) files.delete(name)
    const into = new URL(process.env.DATABASE_URL!)
    into.pathname = '/kakite_back_test'
    await db().execute(sql.raw('create database kakite_back_test'))
    try {
      await assert.rejects(
        run(new URL('../../../scripts/bring-back.sh', import.meta.url).pathname, [String(into)], {
          env: { ...process.env, KAKITE_COPY_KEY: key },
        }),
      )
      assert.equal(
        execFileSync('psql', [String(into), '-Atc', "select count(*) from pg_tables where schemaname = 'public'"])
          .toString()
          .trim(),
        '0',
      )
    } finally {
      await db().execute(sql.raw('drop database if exists kakite_back_test with (force)'))
    }
  },
)

test('while a new version starts, an older list never takes the place of a newer one', { skip }, async () => {
  files.clear()
  await keepOutside()
  const all = await Promise.all([1, 2, 3].map(() => person()))
  await Promise.all(
    all.map(async ({ id }) => {
      await deleteEverything(id)
      await keepOutside()
    }),
  )
  const list = [...files.values()][0]!.toString()
  assert.deepEqual(
    [files.size, list.split('\n').filter((line) => line.startsWith('people ')).length, list.endsWith('all 3\n')],
    [1, 3, true],
  )
  assert.equal((await db().select().from(deleted)).length >= 3, true)
})
test(
  'a night that was missed is told, also when the next one works, and online also when there’s no room for it',
  { skip },
  async () => {
    files.clear()
    await makeCopy()
    await db()
      .update(noted)
      .set({ at: new Date(Date.now() - 40 * HOUR_MS) })
      .where(eq(noted.name, 'copy'))
    await copyAtNight()
    assert.deepEqual(
      (await whatBroke()).map(({ code }) => code),
      ['copy of the database: none for more than a day'],
    )
    const { COPY_LOCK, KAKITE_ADDRESS } = process.env
    delete process.env.COPY_LOCK
    try {
      await copyAtNight()
      assert.equal((await whatBroke()).length, 1)
      process.env.KAKITE_ADDRESS = 'https://kakite.example'
      await copyAtNight()
      assert.equal((await whatBroke()).length, 2)
    } finally {
      Object.assign(process.env, { COPY_LOCK })
      if (KAKITE_ADDRESS === undefined) delete process.env.KAKITE_ADDRESS
      else process.env.KAKITE_ADDRESS = KAKITE_ADDRESS
    }
  },
)
test('a night without a copy is trouble, and it’s tried again', { skip }, async () => {
  await person()
  files.clear()
  isBroken = true
  await assert.rejects(copyAtNight())
  assert.equal(await notedAs('copy'), undefined)
  isBroken = false
  await copyAtNight()
  // The copy, and the list without which it's of no use.
  assert.equal(files.size, 2)
  // One a night is enough.
  await copyAtNight()
  assert.equal(files.size, 2)
  assert.ok((await makeCopy())!.tables > 10)
})
