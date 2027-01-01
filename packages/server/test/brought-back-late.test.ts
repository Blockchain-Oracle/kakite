// A copy that never knew something: what was made and deleted after it. That must not come back from a device either.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import { connected, jobs, people } from '../src/db/schema.ts'
import { keepOutside, makeCopy } from '../src/outside.ts'
import { thingsOf } from '../src/things.ts'
import { person } from './setup.ts'
import { asks, backInto, bringBack, dropInto, files, freshInto, skip } from './copy-box.ts'

const run = promisify(execFile)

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
