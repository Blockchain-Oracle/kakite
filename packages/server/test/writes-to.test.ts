// They picked what to ask somebody they know: “Can we have lunch on Tuesday at one?”. It goes on a card, word for word, to where they write to that person, and nobody thinks.
import { call, pretend, says } from './pretend.ts'
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { addressOf } from '@kakite/core/memory/says'
import { and, eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import type { Place } from '@kakite/core/kept/thing'
import { asJob } from '../src/kept/jobs.ts'
import { db } from '../src/db/index.ts'
import { connected, things } from '../src/db/schema.ts'
import { asks, cardsIn, over, until } from './job-ready.ts'
import { person } from './setup.ts'

const WORDS = 'Can we have lunch on Tuesday at one?',
  TIME = { from: '2030-01-08T12:00:00.000Z', until: '2030-01-08T13:30:00.000Z' },
  AT = '2026-12-30T09:00:00.000Z',
  mails = (address: string): Place => ({ app: 'Gmail', key: 'gmail', address, times: 2, last: AT })
const { thinks, heard, did } = pretend({
  GMAIL_SEND_EMAIL: {
    is: 'others',
    to: ['recipient_email'],
    about: ['subject'],
    words: ['body'],
    takes: { recipient_email: {}, subject: {}, body: {} },
    does: () => ({ id: 'sent-1' }),
  },
})
beforeEach(() => {
  heard.length = did.length = thinks.length = 0
})
/** They know Maya, and picked Tuesday for lunch with her. */
async function picks(at: Place[], { name = 'Maya', always = false } = {}) {
  const who = await person(),
    to = newId()
  await db()
    .insert(things)
    .values({
      id: to,
      owner: who.id,
      kind: 'person',
      words: name,
      body: { at, from: { at: AT, by: 'signed' } },
      n: 1,
      madeAt: new Date(AT),
    } as typeof things.$inferInsert)
  const asked = await asks(
    'When can I have lunch with Maya?',
    { writes: { to, words: WORDS, about: 'Lunch', time: TIME } },
    Promise.resolve(who),
  )
  if (always)
    await db()
      .update(connected)
      .set({ may: { others: 'always' } })
      .where(and(eq(connected.owner, who.id), eq(connected.app, 'gmail')))
  return asked
}

test('the words stand on a card to where they write to her, and nobody thinks', async () => {
  const { id } = await picks([mails('maya@example.com')]),
    job = await over(id),
    [card, ...more] = await cardsIn(id)
  assert.deepEqual([job.stands, heard.length, did.length, more.length], ['done', 0, 0, 0])
  assert.deepEqual([card!.words, card!.about, card!.stands], [WORDS, 'Lunch', 'waiting'])
  assert.deepEqual(
    card!.to.map((one) => [one.called ?? one.name, addressOf(one)]),
    [['Maya', 'maya@example.com']],
  )
  // Their day stands under it on every device of theirs.
  assert.deepEqual(asJob(job).writes, { words: WORDS, time: TIME })
})
test('rule 22: “Always” doesn’t count for words Kakite put together, so they press Send', async () => {
  const { id } = await picks([mails('maya@example.com')], { always: true })
  await over(id)
  const [card] = await cardsIn(id)
  assert.equal((card!.place as { always?: boolean }).always ?? false, false)
  assert.equal(card!.stands, 'waiting')
})
test('the name is the one they have for her, also when they only said a part of it', async () => {
  const { id } = await picks([mails('maya@example.com')], { name: 'Maya Okafor' })
  await over(id)
  const [card] = await cardsIn(id)
  assert.equal(card!.to[0]!.called ?? card!.to[0]!.name, 'Maya Okafor')
})
test('where it goes isn’t known, so somebody thinks, and gets the words as they are', async () => {
  thinks.push(() => [
    call('ask_the_person', { question: 'Where do you write to Maya?', choices: ['Gmail', 'Slack'] }, 'q'),
  ])
  const { id } = await picks([]),
    job = await until(id, ({ stands }) => stands === 'asking')
  assert.equal(heard.length, 1)
  assert.match(JSON.stringify(heard[0]), /word for word[^]*Can we have lunch on Tuesday at one\?/)
  assert.equal(job.shows.question?.says, 'Where do you write to Maya?')
})
test('said more while the card waits, it’s heard by somebody who thinks, and only once', async () => {
  const { id, mine } = await picks([mails('maya@example.com')])
  await over(id)
  thinks.push(() => [says('I did.')])
  await mine.do({ do: 'say', id, words: 'Say hi to her too' })
  const job = await over(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 1)
  assert.equal((await cardsIn(id)).length, 1)
})
test('somebody else’s person is nobody here', async () => {
  const { id } = await asks('Lunch', { writes: { to: newId(), words: WORDS, about: 'Lunch' } }),
    job = await over(id)
  assert.equal(job.stands, 'stuck')
  assert.equal((await cardsIn(id)).length, 0)
})
