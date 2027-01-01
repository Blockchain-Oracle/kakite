import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newNote, nextOf } from '@kakite/core/kept/thing'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { kindOf } from '../src/broke.ts'
import { db } from '../src/db/index.ts'
import { jobs, people } from '../src/db/schema.ts'
import { forgetWhatWasRead } from '../src/agent/clean-up.ts'
import { thingsOf } from '../src/things.ts'
import { call, pretend, says } from './pretend.ts'
import { person } from './setup.ts'
import { row, over, asks, TASKS } from './job-ready.ts'

test('five at once are five, also when they go on from before', async () => {
  pretend(TASKS)
  const { mine, id, owner } = await asks('One')
  await over(id)
  for (let i = 0; i < 5; i++)
    await mine.do({ do: 'ask', id: newId(), words: 'More', device: 'here', can: [], zone: 'Africa/Lagos' })
  await assert.rejects(mine.do({ do: 'say', id, words: 'And another' }), { code: 'too-many-jobs' })
  await db().update(jobs).set({ stands: 'done' }).where(eq(jobs.owner, owner))
})

test('nobody’s words are in our log', () => {
  const error = new Error('at 7 we meet Maya\nat the station:1:2')
  assert.ok(!JSON.stringify(kindOf(error)).includes('meet') && !JSON.stringify(kindOf(error)).includes('station'))
  assert.ok(kindOf(error).at.length > 0)
})

test('what it read is gone a day after it began, also when they said something to it since, and what it did can still be put back', async () => {
  const { thinks } = pretend(TASKS),
    { id } = await asks('Any mail? And add milk')
  thinks.push(
    () => [call('mail_read', {}), call('todo_add', { content: 'milk' })],
    () => [says('One, and milk is on it.')],
  )
  await over(id)
  await db()
    .update(jobs)
    .set({ madeAt: new Date(Date.now() - 25 * 3_600_000) })
    .where(eq(jobs.id, id))
  // They look at it an hour ago. It was read yesterday.
  await db()
    .update(jobs)
    .set({ stoodAt: new Date(Date.now() - 3_600_000) })
    .where(eq(jobs.id, id))
  const before = await row(id)
  assert.match(JSON.stringify(before.heard), /Dear assistant/)
  await forgetWhatWasRead()
  const now = await row(id)
  assert.doesNotMatch(JSON.stringify([now.heard, now.codes]), /Dear assistant/)
  assert.deepEqual(
    [now.forgotten, now.undoes, now.steps, now.shows.says],
    [false, before.undoes, before.steps, before.shows.says],
  )
  // Once is enough: it isn't written again every minute.
  await forgetWhatWasRead()
  assert.equal((await row(id)).n, now.n)
})

test('what a guest signs is one thing, also when it becomes a job, and only once for each note', async () => {
  pretend(TASKS)
  const guest = await person({ guest: true }),
    things = thingsOf(guest.id),
    worked = async () =>
      (await db().select({ worked: people.worked }).from(people).where(eq(people.id, guest.id)))[0]!.worked
  for (let i = 1; i <= 3; i++) {
    const note = newNote(`Add ${i}`)
    await things.save([note])
    const { id } = await asks(`Add ${i}`, { note: note.id }, Promise.resolve(guest))
    await over(id)
    assert.equal(await worked(), i)
    // It's a job now, and the note of it goes.
    await things.save([nextOf(note, { gone: true })])
    assert.equal(await worked(), i)
  }
  await assert.rejects(asks('One more', {}, Promise.resolve(guest)), { code: 'sign-in-first' })
  // Somebody else's note doesn't make a job free, and neither does one that's a job already.
  const other = await person({ guest: true }),
    its = newNote('Add milk'),
    count = async () =>
      (await db().select({ worked: people.worked }).from(people).where(eq(people.id, other.id)))[0]!.worked
  await over(
    (await asks('Add milk', { note: (await db().select().from(jobs).limit(1))[0]!.from.note! }, Promise.resolve(other)))
      .id,
  )
  assert.equal(await count(), 1)
  await thingsOf(other.id).save([its])
  for (const more of [2, 3]) {
    await over((await asks('Add milk', { note: its.id }, Promise.resolve(other))).id)
    assert.equal(await count(), more)
  }
})
