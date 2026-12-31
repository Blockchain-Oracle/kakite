// A copy is only good when it can be brought back. So one is made, locked, put away, brought back into an empty database, and looked at.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { whatBroke } from '../src/broke.ts'
import { db } from '../src/db/index.ts'
import { cards, deleted, jobs, noted, people, sessions, talkLinks, things } from '../src/db/schema.ts'
import { copyAtNight, keepOutside, makeCopy } from '../src/outside.ts'
import { deleteEverything } from '../src/people.ts'
import { notedAs } from '../src/tell.ts'
import { thingsOf } from '../src/things.ts'
import { person } from './setup.ts'
import { asks, breaks, bringBack, dropInto, files, freshInto, skip } from './copy-box.ts'

const HOUR_MS = 3_600_000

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

    const its = await freshInto(),
      ask = asks(its)
    try {
      const { stdout } = await bringBack(its)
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
      await assert.rejects(bringBack(its))
      // Without the list of what was deleted, nobody gets in.
      await freshInto()
      for (const name of files.keys()) if (name.startsWith('gone/')) files.delete(name)
      await assert.rejects(bringBack(its))
    } finally {
      await dropInto()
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
  breaks(true)
  await assert.rejects(copyAtNight())
  assert.equal(await notedAs('copy'), undefined)
  breaks(false)
  await copyAtNight()
  // The copy, and the list without which it's of no use.
  assert.equal(files.size, 2)
  // One a night is enough.
  await copyAtNight()
  assert.equal(files.size, 2)
  assert.ok((await makeCopy())!.tables > 10)
})
