// "Every morning at eight, show me what's on." Our server begins it each time, with every computer of theirs off.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { madeBy } from '@kakite/core/deeds/index'
import { nextAfter } from '@kakite/core/kept/every'
import { asSeen, pausedOrOn, routineOf, type Routine } from '@kakite/core/kept/routine'
import { nextOf, type Change } from '@kakite/core/kept/thing'
import { and, asc, eq, sql } from 'drizzle-orm'
import { beginAgain } from '../src/agent/again.ts'
import { db } from '../src/db/index.ts'
import { jobs, things } from '../src/db/schema.ts'
import { asChange, thingsOf } from '../src/things.ts'
import { asks, over, row, TASKS, wait } from './job-ready.ts'
import { call, pretend } from './pretend.ts'

const EVERY = { at: '08:00' },
  ZONE = 'Africa/Lagos',
  WORDS = 'Show me what’s on today'
const lies = async (id: string) => (await db().select().from(things).where(eq(things.id, id)))[0]!,
  now = async (id: string) => routineOf(await lies(id)),
  runs = (owner: string, id: string) =>
    db()
      .select()
      .from(jobs)
      .where(and(eq(jobs.owner, owner), sql`${jobs.from} ->> 'routine' = ${id}`))
      .orderBy(asc(jobs.n)),
  /** Its hour has come, and a few more went by before that. */
  comes = async (id: string, more: Partial<Routine> = {}) => {
    const body = { ...(await now(id)), at: '2026-12-01T07:00:00.000Z', ...more }
    await db().update(things).set({ body }).where(eq(things.id, id))
  }
async function set(says: string) {
  const its = madeBy('routine', { what: WORDS, at: EVERY }, { now: Date.now(), zone: ZONE })!,
    started = pretend(TASKS)
  const { owner, mine, id } = await asks(says, {}),
    first = await over(id)
  await thingsOf(owner).save([its])
  return { its, started, owner, mine, first }
}

test('the first time is at once, shows that it’s set, and taking that back takes all of it away', async () => {
  const { its, started, owner, mine } = await set('Hello'),
    id = crypto.randomUUID()
  await mine.do({
    do: 'ask',
    id,
    words: 'Every morning at eight, show me what’s on today',
    device: 'here',
    can: [],
    zone: ZONE,
    routine: its.id,
  })
  const done = await over(id)
  assert.deepEqual(
    done.steps.map(({ says, stands, due, canUndo }) => [says.split(',')[0], stands, due, canUndo]),
    [['Every morning', 'done', its.id, true]],
  )
  const heard = JSON.stringify(started.heard.at(-1)!.input)
  assert.match(heard, /again and again: Every morning.*don't do now/)
  assert.match(heard, new RegExp(WORDS))
  // What they saw right away isn't news the next morning.
  assert.equal((await now(its.id)).ran, undefined)
  await mine.do({ do: 'undo', id, step: done.steps[0]!.id })
  await over(id)
  assert.equal((await lies(its.id)).gone, true)
  await comes(its.id, { zone: ZONE, every: EVERY })
  await beginAgain()
  assert.equal((await runs(owner, its.id)).length, 1)
})

test('however many were missed, one comes of it, once, and the next is tomorrow', async () => {
  const { its, owner } = await set('Hello')
  await comes(its.id)
  await Promise.all([beginAgain(), beginAgain(), beginAgain()])
  const all = await runs(owner, its.id),
    after = await now(its.id)
  assert.equal(all.length, 1)
  assert.deepEqual([all[0]!.asked, all[0]!.from.zone, after.ran], [WORDS, ZONE, all[0]!.id])
  assert.equal(Date.parse(after.at), nextAfter(EVERY, Date.now(), ZONE))
  assert.equal((await over(all[0]!.id)).stands, 'done')
})

test('it never goes beside the one before, and one that still waits for them gives its place to the new one', async () => {
  const { its, owner, started } = await set('Hello')
  await comes(its.id)
  await beginAgain()
  const [first] = await runs(owner, its.id)
  await comes(its.id)
  await beginAgain()
  assert.equal((await runs(owner, its.id)).length, 1)
  assert.ok(Date.parse((await now(its.id)).at) > Date.now())
  started.thinks.push(() => [call('ask_the_person', { question: 'Which calendar?', answers: [] })])
  assert.equal((await over(first!.id)).stands, 'asking')
  await comes(its.id)
  await beginAgain()
  const all = await runs(owner, its.id)
  assert.deepEqual([all.length, (await row(first!.id)).stands], [2, 'stopped'])
  await over(all[1]!.id)
})

test('twice in a row nothing came of it: it stops trying, and goes on when they say so', async () => {
  const { its, owner, started } = await set('Hello'),
    fails = async () => {
      await comes(its.id)
      started.thinks.push(
        ...Array.from({ length: 9 }, () => () => {
          throw new Error('nobody there')
        }),
      )
      await beginAgain()
      const last = (await runs(owner, its.id)).at(-1)!
      assert.equal((await over(last.id)).stands, 'stuck')
      started.thinks.length = 0
      await wait(50)
      return now(its.id)
    }
  const once = await fails(),
    twice = await fails()
  assert.deepEqual([once.paused, twice.paused, twice.failed], [undefined, true, 2])
  await comes(its.id)
  await beginAgain()
  assert.equal((await runs(owner, its.id)).length, 2)
  const [on] = await thingsOf(owner).save([pausedOrOn(asChange(await lies(its.id)))])
  assert.deepEqual([routineOf(on!).paused, routineOf(on!).failed], [undefined, undefined])
  assert.ok(Date.parse(routineOf(on!).at) > Date.now())
})

test('two devices, and never two of it: what they want counts, and when it ran stays', async () => {
  const { its, owner } = await set('Hello'),
    has: Change = asChange(await lies(its.id))
  await comes(its.id)
  await beginAgain()
  const { ran, at } = await now(its.id)
  // The phone had it from before it ran, and pauses it now. So does the computer, in the same minute.
  await db()
    .update(things)
    .set({ marks: [...(await lies(its.id)).marks, crypto.randomUUID()] })
    .where(eq(things.id, its.id))
  await thingsOf(owner).save([pausedOrOn(has)])
  const met = await now(its.id)
  assert.deepEqual([met.paused, met.ran, met.at], [true, ran, at])
  const alarm = madeBy('alarm', { at: EVERY }, { now: Date.now(), zone: ZONE })!
  await thingsOf(owner).save([alarm])
  await thingsOf(owner).save([nextOf(alarm, { words: 'Up' })])
  await thingsOf(owner).save([nextOf(alarm, { words: 'Get up' })])
  const all = await db().select().from(things).where(eq(things.owner, owner))
  assert.deepEqual(
    all
      .filter(({ gone }) => !gone)
      .map(({ kind, words }) => [kind, words])
      .toSorted(),
    [
      ['alarm', 'Get up'],
      ['routine', WORDS],
    ],
  )
  const seen = routineOf(asSeen(asChange(await lies(its.id))))
  assert.equal(seen.seen, ran)
})
