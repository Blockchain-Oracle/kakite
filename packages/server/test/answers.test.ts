// "Remind Sam?" Two days after a question went out, its conversation is looked at once: only there, only while somebody is there to hear of it, and never when it isn't sure.
import { haveThem, pretend } from './pretend.ts'
import { eq, inArray } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectedOf } from '../src/apps/connected.ts'
import { sendDue } from '../src/cards/out.ts'
import { asCard } from '../src/cards/row.ts'
import { cardsOf } from '../src/cards/yes.ts'
import { db } from '../src/db/index.ts'
import { cards, connected } from '../src/db/schema.ts'
import { lookForAnswers } from '../src/inbox/answers.ts'
import { elapsed, exact, now, until } from './card-ready.ts'
import { asks, cardsIn, over } from './job-ready.ts'
import { person } from './setup.ts'

const HOUR = 3_600_000,
  DAY = 24 * HOUR
type Mail = { id: string; from: string; words: string; at: number; thread?: string }
let mails: Mail[] = [],
  isDown = false
const ME = 'ola@example.com',
  SAM = 'sam@example.com',
  MAYA = 'maya@example.com',
  MINUTE = 60_000,
  asHeaders = ({ from }: Mail) => [
    { name: 'From', value: `${from === SAM ? 'Sam Bello' : from === MAYA ? 'Maya' : 'Ola'} <${from}>` },
    { name: 'To', value: from === ME ? `Sam Bello <${SAM}>` : ME },
  ],
  textOf = ({ words }: Mail) => ({ data: Buffer.from(words).toString('base64url') })
const { did, heard } = pretend({
  GMAIL_FETCH_MESSAGE_BY_THREAD_ID: {
    is: 'reads',
    takes: { thread_id: {} },
    does: ({ thread_id: thread }) =>
      isDown
        ? { error: 'It broke', status_code: 500 }
        : {
            messages: mails
              .filter((one) => (one.thread ?? 't1') === thread)
              .map((one) => ({
                messageId: one.id,
                labelIds: one.from === ME ? ['SENT'] : ['INBOX'],
                messageTimestamp: new Date(one.at).toISOString(),
                messageText: one.words,
                sender: asHeaders(one)[0]!.value,
                payload: { mimeType: 'text/plain', headers: asHeaders(one), body: textOf(one) },
              })),
          },
  },
  GMAIL_LIST_THREADS: {
    is: 'reads',
    takes: { query: {}, max_results: {}, verbose: {} },
    does: ({ query }) => ({
      threads: mails
        .filter(({ from }) => String(query).includes(`from:${from}`))
        .map((one) => ({
          id: one.thread ?? 't1',
          messages: [
            {
              id: one.id,
              internalDate: String(one.at),
              labelIds: ['INBOX'],
              payload: { mimeType: 'text/plain', headers: asHeaders(one), body: textOf(one) },
            },
          ],
        })),
    }),
  },
  GMAIL_REPLY_TO_THREAD: {
    is: 'others',
    to: ['recipient_email'],
    words: ['message_body'],
    takes: { thread_id: {}, message_body: {}, recipient_email: {} },
    does: ({ thread_id: threadId }) => ({ id: 'sent-1', threadId, labelIds: ['SENT'] }),
  },
})

/** It went out so long ago, the way a question does. */
async function went(ago: number, words = 'Dinner at mine on Sunday? Can you come?', more: { owner?: string } = {}) {
  const owner = more.owner ?? (await person()).id
  if (!more.owner) await haveThem(owner, { who: ME })
  const [gmail] = await connectedOf(owner),
    [card] = await cardsOf(owner).make([
      {
        way: 'app',
        app: 'Gmail',
        to: [{ name: 'Sam', address: SAM }],
        words,
        place: { at: gmail!.id, logo: 'gmail', thread: 't1', awaits: {} },
      },
    ])
  await db()
    .update(cards)
    .set({ stands: 'sent', stoodAt: new Date(Date.now() - ago) })
    .where(eq(cards.id, card!.id))
  did.length = 0
  const looked = new Map<string, number>()
  return {
    owner,
    id: card!.id,
    look: (at = Date.now()) => lookForAnswers([owner], { now: at, looked }),
    its: async () => asCard(await now(card!.id)).awaits,
  }
}
const mine = (ago: number): Mail => ({ id: 'mine', from: ME, words: 'Can you come?', at: Date.now() - ago }),
  sams = (ago: number, more: Partial<Mail> = {}): Mail => ({
    id: 'sams',
    from: SAM,
    words: 'Yes, I’ll be there.',
    at: Date.now() - ago,
    ...more,
  })

test('nobody is asked before two days, and then it says since when it’s late', async () => {
  mails = [mine(DAY)]
  const young = await went(DAY)
  await young.look()
  assert.deepEqual([did.length, (await young.its())?.late], [0, undefined])
  mails = [mine(2 * DAY + HOUR)]
  const old = await went(2 * DAY + HOUR)
  await old.look()
  const first = await old.its()
  assert.ok(first?.late)
  assert.equal(first.thread, 't1')
  // It isn't asked every half a minute, and the next day it's looked anew.
  did.length = 0
  await old.look(Date.now() + HOUR)
  assert.equal(did.length, 0)
  await old.look(Date.now() + DAY)
  assert.notEqual((await old.its())?.late, first.late)
})
test('whoever answered isn’t waited for any more, and neither is whoever wrote somewhere else or was asked again by hand', async () => {
  const ASKED = 3 * DAY
  for (const [why, came] of [
    ['answered', sams(DAY)],
    ['in another email', sams(DAY, { thread: 't2' })],
    ['asked again in Gmail', { ...mine(DAY), id: 'again' }],
  ] as const) {
    mails = [mine(ASKED), came]
    const { look, its } = await went(ASKED)
    await look()
    assert.equal(await its(), undefined, why)
  }
  mails = [sams(4 * DAY), mine(ASKED)]
  const { look, its } = await went(ASKED)
  await look()
  assert.ok((await its())?.late, 'what Sam wrote before that isn’t an answer')
})
test('not sure, so nothing is said: the app is down, it may not be read, no device is there', async () => {
  mails = [mine(3 * DAY)]
  const { owner, look, its } = await went(3 * DAY)
  isDown = true
  await look()
  isDown = false
  assert.deepEqual(await its().then((one) => [one !== undefined, one?.late]), [true, undefined])
  did.length = 0
  await look(Date.now() + 60_000)
  assert.equal(did.length, 0, 'an app that’s down gets half an hour')
  await lookForAnswers([])
  await db()
    .update(connected)
    .set({ may: { reads: 'ask' } })
    .where(eq(connected.owner, owner))
  await look(Date.now() + HOUR)
  assert.deepEqual([did.length, (await its())?.late], [0, undefined])
})
test('asked twice in one conversation it’s one answer, and after two weeks it’s over', async () => {
  mails = [mine(3 * DAY)]
  const first = await went(4 * DAY),
    second = await went(3 * DAY, 'So, can you come?', { owner: first.owner })
  await second.look()
  assert.equal(await first.its(), undefined)
  assert.ok((await second.its())?.late)
  const old = await went(15 * DAY)
  await old.look()
  assert.deepEqual([did.length, await old.its()], [0, undefined])
})
test('asked once is enough, whatever they say', async () => {
  mails = [mine(3 * DAY)]
  const { owner, id, look, its } = await went(3 * DAY)
  await look()
  const [card] = await cardsOf(owner).do({ do: 'told', id })
  assert.deepEqual([card?.stands, card?.awaits], ['sent', undefined])
  await look(Date.now() + DAY)
  assert.equal(await its(), undefined)
})
test('a question that goes out is waited for from then on, and anything else isn’t', async () => {
  const { id: owner } = await person()
  await haveThem(owner, { who: ME })
  const [gmail] = await connectedOf(owner)
  for (const [words, isAwaited] of [
    ['Can you come?', true],
    ['See you then.', false],
  ] as const) {
    mails = [sams(HOUR, { words: 'Dinner?' })]
    const its = await asks(words, { letter: { at: gmail!.id, thread: 't1' } }, Promise.resolve({ id: owner }) as never)
    await over(its.id)
    const [card] = await cardsIn(its.id),
      [counts] = await cardsOf(owner).do({ do: 'yes', cards: [exact(asCard(card!))] })
    await elapsed(card!.id)
    await cardsOf(owner).do({ do: 'release', cards: [exact(counts!)] })
    await sendDue()
    await until(async () => (await now(card!.id)).stands === 'sent')
    assert.equal(asCard(await now(card!.id)).awaits !== undefined, isAwaited, words)
  }
})
test('reminded, it’s the same question once more, without an AI, and nobody is asked a third time', async () => {
  const { id: owner } = await person()
  await haveThem(owner, { who: ME })
  const [gmail] = await connectedOf(owner),
    words = 'Dinner at mine on Sunday? Can you put it in your calendar?',
    again = () =>
      asks(words, { letter: { at: gmail!.id, thread: 't1', again: 'same' } }, Promise.resolve({ id: owner }) as never)
  mails = [sams(4 * DAY), { ...mine(3 * DAY), words }]
  heard.length = 0
  const its = await again(),
    job = await over(its.id),
    [card] = await cardsIn(its.id)
  assert.deepEqual([job.stands, card?.words, card?.place.again, heard.length], ['done', words, true, 0])
  // Sam answered while “Remind Sam?” stood there.
  mails.push(sams(1_000))
  const late = await again(),
    stuck = await over(late.id)
  assert.equal(stuck.stands, 'stuck')
  assert.match(JSON.stringify(stuck), /Sam has answered meanwhile/)
  assert.equal((await cardsIn(late.id)).length, 0)
})

/** "Can you come?" to Sam and to Maya, out of the same order and both on their way. */
async function askedBoth(words = 'Which evening can you come?') {
  const { id: owner } = await person()
  await haveThem(owner, { who: ME })
  const [gmail] = await connectedOf(owner),
    ids: string[] = [],
    group = newId()
  for (const [from, thread] of [
    [SAM, 't1'],
    [MAYA, 't-maya'],
  ] as const) {
    mails = [{ id: `before-${thread}`, from, words: 'Dinner?', at: Date.now() - HOUR, thread }]
    const its = await asks(words, { letter: { at: gmail!.id, thread } }, Promise.resolve({ id: owner }) as never)
    await over(its.id)
    ids.push((await cardsIn(its.id))[0]!.id)
  }
  await db().update(cards).set({ group }).where(inArray(cards.id, ids))
  const all = await Promise.all(ids.map(async (id) => asCard(await now(id)))),
    counting = await cardsOf(owner).do({ do: 'yes', cards: all.map(exact) })
  await Promise.all(ids.map((id) => elapsed(id)))
  await cardsOf(owner).do({ do: 'release', cards: counting.map(exact) })
  await sendDue()
  await until(async () => (await Promise.all(ids.map(now))).every(({ stands }) => stands === 'sent'))
  mails = []
  did.length = 0
  const looked = new Map<string, number>()
  return {
    owner,
    ids,
    look: (at = Date.now()) => lookForAnswers([owner], { now: at, looked }),
    both: async () => Promise.all(ids.map(async (id) => asCard(await now(id)).awaits)),
  }
}
const mayas = (at: number, more: Partial<Mail> = {}): Mail => ({
  id: 'mayas',
  from: MAYA,
  words: 'Any day but Saturday!',
  at,
  thread: 't-maya',
  ...more,
})
test('several asked at once: whoever answered is known within minutes, with one look for all of them', async () => {
  const { ids, look, both } = await askedBoth()
  assert.deepEqual(
    (await both()).map((one) => [one?.many, one?.came]),
    [
      [true, undefined],
      [true, undefined],
    ],
  )
  mails = [mayas(Date.now() + 1_000)]
  await look()
  const [sam, maya] = await both()
  assert.deepEqual([did.length, sam?.came], [1, undefined])
  assert.ok(maya?.came)
  assert.deepEqual([asCard(await now(ids[1]!)).stands, maya.many], ['sent', true])
  // It isn't looked every half a minute, and never again for Maya.
  await look(Date.now() + MINUTE)
  assert.equal(did.length, 1)
  await look(Date.now() + 6 * MINUTE)
  assert.equal(did.length, 2)
  assert.doesNotMatch(JSON.stringify(did[1]!.args), /maya/)
})
test('an email about something else isn’t an answer to that question', async () => {
  const { look, both } = await askedBoth()
  mails = [mayas(Date.now() + 1_000, { thread: 't-other' })]
  await look()
  assert.deepEqual(
    (await both()).map((one) => one?.came),
    [undefined, undefined],
  )
})
test('whoever is missing can still be reminded, and both are still one question afterwards', async () => {
  const { owner, ids, look, both } = await askedBoth()
  await db()
    .update(cards)
    .set({ stoodAt: new Date(Date.now() - 3 * DAY) })
    .where(inArray(cards.id, ids))
  mails = [mine(3 * DAY), mayas(Date.now() - DAY)]
  await look()
  const [sam, maya] = await both()
  assert.ok(sam?.late && !sam.came)
  assert.ok(maya?.came && !maya.late)
  await cardsOf(owner).do({ do: 'told', id: ids[0]! })
  const [after] = await both()
  assert.deepEqual([after?.many, after?.reminded], [true, true])
  // Sam answers then, and it's known all the same.
  mails.push(sams(-1_000))
  await look(Date.now() + HOUR)
  assert.ok((await both())[0]?.came)
})
test('told once, put away, and brought back', async () => {
  const { owner, ids, look, both } = await askedBoth(),
    round = (is: 'seen' | 'over' | 'on') => cardsOf(owner).do({ do: 'round', ids, is })
  await round('seen')
  assert.deepEqual(
    (await both()).map((one) => one?.seen),
    [true, true],
  )
  await round('over')
  did.length = 0
  await look(Date.now() + HOUR)
  assert.deepEqual([did.length, (await both()).every((one) => one?.over)], [0, true])
  await round('on')
  assert.deepEqual(
    (await both()).map((one) => [one?.over, one?.seen]),
    [
      [undefined, true],
      [undefined, true],
    ],
  )
  await look(Date.now() + 15 * DAY)
  assert.deepEqual(await both(), [undefined, undefined])
})
