import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import { jobs } from '../src/db/schema.ts'
import { forgetWhatWasRead } from '../src/agent/clean-up.ts'
import { call, pretend, says } from './pretend.ts'
import { row, until, over, asks, TASKS, later } from './job-ready.ts'

const few = (number: string) =>
  call(
    'answer_with_a_few',
    {
      says: 'Here are the messages.',
      others: 0,
      next: [],
      rows: ['mail', 'todo'].map((app) => ({ what: 'Message', who: '', when: '', link: '', file: '', app })),
    },
    number,
  )

test('an answer can only badge a source it read for this question', async () => {
  const { thinks } = pretend(TASKS),
    { mine, id } = await asks('Which messages?')
  thinks.push(
    () => [call('mail_read', {}, 'read')],
    () => [few('first')],
  )
  const first = await over(id)
  assert.deepEqual(first.shows.rows, [{ what: 'Message', app: 'mail', logo: 'mail' }, { what: 'Message' }])
  thinks.push(() => [few('second')])
  await mine.do({ do: 'say', id, words: 'And tomorrow?' })
  const second = await over(id)
  assert.deepEqual(second.shows.rows, [{ what: 'Message' }, { what: 'Message' }])
  assert.equal(second.shows.isUnchecked, true)
})

test('a new request before a scheduled check keeps its first read in the new answer', async () => {
  const { thinks } = pretend(TASKS),
    { mine, id } = await asks('Check mail in an hour')
  thinks.push(() => [later('Check mail', 'later')])
  assert.equal((await over(id)).stands, 'waits')
  thinks.push(
    () => [call('mail_read', {}, 'read')],
    () => [few('now')],
  )
  await mine.do({ do: 'say', id, words: 'Check now instead' })
  const now = await over(id)
  assert.equal(now.wakesAt, null)
  assert.equal(now.shows.looked?.[0]?.logo, 'mail')
  assert.equal(now.shows.rows?.[0]?.logo, 'mail')
})

test('a talk keeps every question with its answer, and goes on after all it read is gone', async () => {
  const { thinks, heard } = pretend(TASKS),
    { mine, id } = await asks('Any mail?')
  thinks.push(
    () => [call('mail_read', {}, 'first')],
    () => [says('Daniel wrote.')],
  )
  const first = await over(id)
  assert.deepEqual(
    [first.shows.looked, first.shows.isUnchecked],
    [[{ says: 'mail_read', app: 'mail', logo: 'mail' }], undefined],
  )
  // Nothing was looked up for this one, and it says so.
  thinks.push(() => [says('He is 34.')])
  await mine.do({ do: 'say', id, words: 'How old is he?', seen: 40 })
  const now = await over(id)
  assert.deepEqual(
    now.talked.map(({ asked, says: said }) => [asked, said]),
    [
      ['Any mail?', 'Daniel wrote.'],
      ['How old is he?', undefined],
    ],
  )
  assert.deepEqual(
    [now.asked, now.shows.says, now.shows.isUnchecked, now.shows.looked],
    ['Any mail?', 'He is 34.', true, undefined],
  )
  assert.match(JSON.stringify(heard.at(-1)!.input), /about 40 percent/)
  await db()
    .update(jobs)
    .set({ stoodAt: new Date(Date.now() - 25 * 3_600_000) })
    .where(eq(jobs.id, id))
  await forgetWhatWasRead()
  thinks.push(() => [says('In May.')])
  await mine.do({ do: 'say', id, words: 'And his birthday?' })
  const last = await over(id)
  assert.deepEqual(
    heard
      .at(-1)!
      .input.slice(1)
      .map(({ content }) => content),
    ['Any mail?', 'Daniel wrote.', 'How old is he?', 'He is 34.', 'And his birthday?'],
  )
  assert.deepEqual([last.talked.length, last.readOthers, last.talked[0]!.looked?.length], [3, true, 1])
  // From somewhere else, by its name. It lands in there, and what's deleted is gone with every answer.
  const again = await asks('Go on about Daniel', {}, Promise.resolve({ id: first.owner, guest: false }))
  thinks.push(
    () => [call('go_on_in', { id })],
    () => [says('Gladly.')],
  )
  await until(id, ({ shows }) => shows.says === 'Gladly.')
  assert.deepEqual(
    [(await row(again.id)).shows.movedTo, (await row(id)).talked.at(-1)!.asked],
    [id, 'Go on about Daniel'],
  )
  await mine.do({ do: 'drop', id })
  const gone = await row(id)
  assert.deepEqual([gone.talked, gone.heard, gone.shows, gone.asked], [[], [], {}, ''])
})

test('nothing they say in a talk is lost, said twice, or kept for longer than a day', async () => {
  const { thinks, heard } = pretend(TASKS),
    { owner, mine, id } = await asks('Any mail?'),
    who = Promise.resolve({ id: owner, guest: false }),
    as = newId()
  thinks.push(
    async () => {
      for (let i = 0; i < 2; i++) await mine.do({ do: 'say', id, words: 'And is it urgent?', as })
      return [call('mail_read', {}, 'first')]
    },
    () => [says('One, and it can wait.')],
  )
  const first = await over(id)
  // Said while it was at the first one: both belong to the one answer. The answer to it got lost, so it was sent twice.
  assert.deepEqual(
    first.talked.map(({ asked }) => asked),
    ['Any mail?\nAnd is it urgent?'],
  )
  assert.equal(JSON.stringify(heard.at(-1)!.input).split('And is it urgent?').length, 2)
  thinks.push(() => [says('Daniel.')])
  await mine.do({ do: 'say', id, words: 'Who from?' })
  await over(id)
  // They have a talk here. Going on in another one doesn't take it along.
  const other = await asks('Add milk', {}, who)
  await over(other.id)
  thinks.push(
    () => [call('go_on_in', { id: other.id }, 'moves')],
    () => [says('Here, then.')],
  )
  await mine.do({ do: 'say', id, words: 'Go on about the milk' })
  const still = await over(id)
  assert.deepEqual([still.gone, still.talked.length, still.shows.says], [false, 3, 'Here, then.'])
  // Going on every day doesn't make what it read stay for longer, and their devices hear when it goes.
  await db()
    .update(jobs)
    .set({ madeAt: new Date(Date.now() - 25 * 3_600_000) })
    .where(eq(jobs.id, id))
  await mine.do({ do: 'say', id, words: 'Thanks' })
  const next = await over(id)
  assert.doesNotMatch(JSON.stringify(next.heard), /Dear assistant/)
  await db()
    .update(jobs)
    .set({ stoodAt: new Date(Date.now() - 25 * 3_600_000) })
    .where(eq(jobs.id, id))
  await forgetWhatWasRead()
  const now = await row(id)
  assert.ok(now.forgotten && now.n > next.n)
})
