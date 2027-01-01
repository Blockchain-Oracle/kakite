// A copy from last night is older than what they did today. What they deleted since must not come back with it.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import {
  cards,
  connected,
  fileBytes,
  files as made,
  jobs,
  people,
  shared,
  sharedFilms,
  things,
} from '../src/db/schema.ts'
import { appsOf } from '../src/apps/connected.ts'
import { cardsOf } from '../src/cards.ts'
import { filesOf } from '../src/files.ts'
import { jobsOf } from '../src/jobs.ts'
import { keepOutside, makeCopy } from '../src/outside.ts'
import { share } from '../src/shared.ts'
import { deleteEverything } from '../src/people.ts'
import { thingsOf } from '../src/things.ts'
import { person } from './setup.ts'
import { asks, backInto, bringBack, dropInto, files, freshInto, skip } from './copy-box.ts'

const HOUR_MS = 3_600_000
const run = promisify(execFile)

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
    await backInto(async (ask, address) => {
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
    await backInto(looksGone)

    // Half a list is no list, and a copy from before the list begins isn't brought back.
    const list = [...files.keys()].find((name) => name.startsWith('gone/'))!,
      whole = files.get(list)!
    files.set(list, Buffer.from(whole.toString().split('\n').slice(1).join('\n')))
    await assert.rejects(
      backInto(async () => {}),
      /isn’t whole/,
    )
    files.set(list, whole)
    const [copy] = [...files.keys()].filter((name) => name.startsWith('copies/'))
    files.set('copies/2026-01-02T01-00-00-000Z.age', files.get(copy!)!)
    files.delete(copy!)
    await assert.rejects(
      backInto(async () => {}),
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

    await backInto(async (ask, address) => {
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
      const { stdout } = await bringBack(address)
      assert.match(stdout, /half back already/)
      // Now it writes the list, and what the copy never knew is still on it.
      await there(address, 'keepOutside({ always: true })')
      assert.match(files.get(list)!.toString(), new RegExp(`^things ${late}$`, 'm'))
    })

    // Without the list nothing goes in at all, so it can be tried again on the same database.
    for (const name of files.keys()) if (name.startsWith('gone/')) files.delete(name)
    const into = await freshInto()
    try {
      await assert.rejects(bringBack(into))
      assert.equal(asks(into)("select count(*) from pg_tables where schemaname = 'public'"), '0')
    } finally {
      await dropInto()
    }
  },
)
