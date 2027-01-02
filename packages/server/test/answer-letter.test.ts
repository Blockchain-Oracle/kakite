import { pretend, says, haveThem } from './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { connected } from '../src/db/schema.ts'
import { whomIn } from '@kakite/core/inbox/who-wrote'
import { gmail } from '../src/inbox/gmail.ts'
import { withoutWords } from '../src/kept/jobs.ts'
import { asks, cardsIn, output, over, row, until } from './job-ready.ts'
import { person } from './setup.ts'

const ASKS = 'Hi Kemi,\n\nDinner at mine on Friday? I can cook at seven.\n\nMaya',
  one = (its: object) => ({
    messageId: 'm1',
    sender: 'Maya Cole <maya@example.com>',
    subject: 'Re: Dinner on Friday',
    to: 'kemi@example.com',
    messageText: ASKS,
    messageTimestamp: '2026-12-30T09:00:00Z',
    labelIds: ['INBOX'],
    ...its,
  }),
  lies = { messages: [one({})] as object[] }
const { thinks, heard, did } = pretend({
  GMAIL_FETCH_MESSAGE_BY_THREAD_ID: { is: 'reads', takes: { thread_id: {} }, does: () => lies },
  GMAIL_REPLY_TO_THREAD: {
    is: 'others',
    to: ['recipient_email'],
    words: ['message_body'],
    takes: { thread_id: {}, message_body: {}, recipient_email: {} },
    does: () => ({ id: 'sent-1' }),
  },
})
/** What the small one answers, that only puts words into sentences. */
const writes = (its: object) => () => [
  says(
    JSON.stringify({
      is: 'words',
      took_back: [],
      for: 'friends',
      to: '',
      sounds: 'warm',
      name: '',
      saved: [],
      text: '',
      look: [],
      selected_in: 'en',
      language: 'en',
      other: '',
      ...its,
    }),
  ),
]
/** They have Gmail, and Maya's letter lies open. */
async function open() {
  const who = await person()
  await haveThem(who.id, { who: 'kemi@example.com' })
  const [its] = await db().select({ id: connected.id }).from(connected).where(eq(connected.owner, who.id))
  return { who: Promise.resolve(who), letter: { at: its!.id, thread: 't1' } }
}
/** The one they have already, and not a second. */
const answer = async (words: string, more: object = {}) => {
  const { who, letter } = await open()
  return asks(words, { letter, ...more }, who)
}

test('what they typed as an answer stands on the card as it is, and nobody thinks', async () => {
  heard.length = 0
  did.length = 0
  const { id } = await answer('Yes, seven is good'),
    job = await over(id),
    [card] = await cardsIn(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 0)
  assert.equal(card?.words, 'Yes, seven is good')
  assert.equal(card?.stands, 'waiting')
  assert.deepEqual(
    card?.to.map(({ name, address }) => [name, address]),
    [['Maya Cole', 'maya@example.com']],
  )
  assert.equal(card?.place.asked, ASKS)
  assert.equal(card?.about, 'Dinner on Friday')
  assert.deepEqual(
    did.map(({ name, args }) => [name, args.thread_id]),
    [['GMAIL_FETCH_MESSAGE_BY_THREAD_ID', 't1']],
  )
  assert.ok(job.readOthers)
})

test('one of the offered answers goes on the card word for word, with the others beside it in their places', async () => {
  heard.length = 0
  const offered = [
      { says: 'Yes, gladly', words: 'Yes, Friday at seven is good!' },
      // Typed, this would be for Kakite. Picked, it's only ever for her.
      { says: 'Ask Tola', words: 'Can you ask Tola to come too, and put it in your calendar?' },
      { says: 'Later', words: 'Sí, pero más tarde.', english: 'Yes, but later.' },
    ],
    { who, letter } = await open(),
    { id } = await asks(offered[1]!.words, { letter: { ...letter, offered } }, who),
    job = await over(id),
    [card] = await cardsIn(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 0)
  assert.equal(card?.words, offered[1]!.words)
  assert.deepEqual(card?.answers, offered)
  assert.equal(card?.place.asked, ASKS)
  // After a day nobody keeps what they could have said.
  assert.deepEqual(withoutWords(await row(id)).letter, letter)
})

test('what they signed is put into sentences by the small one, with her letter beside it', async () => {
  heard.length = 0
  thinks.push(writes({ text: 'Yes, Friday at seven is good.' }))
  const { id } = await answer('yes friday seven good', { signed: true }),
    job = await over(id),
    [card] = await cardsIn(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 1)
  assert.match(JSON.stringify(heard[0]), /I can cook at seven/)
  assert.equal(card?.words, 'Yes, Friday at seven is good.')
})

test('with something to do besides, somebody thinks, and knows what lay open', async () => {
  heard.length = 0
  thinks.push(writes({ is: 'more' }), () => [says('It’s ten minutes by bus.')])
  const { id } = await answer('Yes, and schedule a bus for me'),
    job = await over(id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 2)
  assert.match(JSON.stringify(heard[1]!.input), /lay open in front of them/)
  assert.match(JSON.stringify(heard[1]!.input), /I can cook at seven/)
  assert.equal((await cardsIn(id)).length, 0)
})

test('what they say about it afterwards is a talk, and the answer isn’t written twice', async () => {
  const { id, mine } = await answer('Yes')
  await over(id)
  heard.length = 0
  thinks.push(() => [says('Shall I write it again?')])
  await mine.do({ do: 'say', id, words: 'Make it warmer', seen: 0 })
  await until(id, ({ stands, talked }) => stands === 'done' && talked.length > 0)
  assert.equal(heard.length, 1)
  assert.equal(output(await over(id), 'letter-answers').length, 1)
})

test('the letter can’t be read: nothing goes on a card, and somebody says so', async () => {
  heard.length = 0
  const had = lies.messages
  lies.messages = []
  thinks.push(() => [says('I can’t find that email any more.')])
  const { id } = await answer('Yes')
  await over(id)
  lies.messages = had
  assert.equal(heard.length, 1)
  assert.equal((await cardsIn(id)).length, 0)
})

test('only the last of somebody else is answered, and where they want it', () => {
  const { said } = gmail.said(
    [
      {
        messages: [
          one({ messageId: 'b', sender: 'Kemi <kemi@example.com>', messageTimestamp: '2026-12-30T10:00:00Z' }),
          one({
            messageId: 'c',
            messageTimestamp: '2026-12-30T11:00:00Z',
            messageText: '<html><body><p>And <b>Tola</b>?</p></body></html>',
            payload: { headers: [{ name: 'Reply-To', value: 'Maya <home@example.com>' }] },
          }),
          one({ messageId: 'd', labelIds: ['DRAFT'] }),
          one({ messageId: 'a' }),
        ],
      },
    ],
    'kemi@example.com',
  )
  assert.deepEqual(
    said.map(({ id, isMine }) => [id, isMine]),
    [
      ['a', undefined],
      ['b', true],
      ['c', undefined],
    ],
  )
  assert.equal(said[2]!.words, 'And Tola?')
  assert.equal(gmail.reply('t1', 'Yes', whomIn(said[2]!)!)?.args.recipient_email, 'home@example.com')
  assert.equal(gmail.reply('t1', 'Yes', whomIn(said[0]!)!)?.args.recipient_email, 'maya@example.com')
})
test('they disconnect it right then: it says so, and nothing runs on and on', async () => {
  const { who, letter } = await open(),
    { id } = await asks('Yes', { letter }, who)
  await db().delete(connected).where(eq(connected.id, letter.at))
  const job = await over(id)
  assert.equal(job.stands, 'stuck')
  assert.match(job.shows.says ?? '', /isn’t connected any more/)
})
