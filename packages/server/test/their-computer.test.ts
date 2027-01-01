import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eq } from 'drizzle-orm'
import { sendDue } from '../src/cards/out.ts'
import { forgetWhatStoodThere } from '../src/cards/waiting.ts'
import { db } from '../src/db/index.ts'
import { cards } from '../src/db/schema.ts'
import { fault, now, over, until, yes, waiting } from './card-ready.ts'

test('pressed on their own computer: only that one begins, and only once, however many ask', async () => {
  const { mine, card } = await waiting({
      way: 'here',
      place: { device: 'mac', holds: 'one' },
      more: [{ name: 'Another box', is: 'What Ada wrote there' }],
    }),
    begin = { do: 'begin' as const, id: card.id, device: 'mac' }
  assert.deepEqual(card.here, { device: 'mac', holds: 'one' })
  await assert.rejects(mine.do(begin), fault('card-changed'), 'not before the yes')
  await mine.do(yes(card))
  await assert.rejects(mine.do(begin), fault('card-changed'), 'and not while it can still be taken back')
  await over(card.id)
  const going = sendDue({ ways: {} })
  await until(async () => (await now(card.id)).stands === 'sending')
  await assert.rejects(mine.do({ ...begin, device: 'phone' }), fault('not-yours'))
  const all = await Promise.allSettled([mine.do(begin), mine.do(begin), mine.do(begin)])
  assert.equal(all.filter(({ status }) => status === 'fulfilled').length, 1)
  await mine.do({ do: 'ended', id: card.id, device: 'mac', how: { is: 'there' } })
  assert.equal((await now(card.id)).stands, 'sent')
  assert.deepEqual((await now(card.id)).more, [], 'and what others wrote in that window isn’t kept')
  await mine.do({ do: 'ended', id: card.id, device: 'mac', how: { is: 'no' } })
  assert.equal((await now(card.id)).stands, 'sent', 'and what was sent stays sent')
  await going
})

test('a day later nothing is kept of what stood in their window, and a yes from before doesn’t count', async () => {
  const { mine, card } = await waiting({
      way: 'here',
      place: { device: 'mac', holds: 'one' },
      more: [{ name: 'Another box', is: 'What Ada wrote there' }],
    }),
    other = await waiting({ more: [{ name: 'When', is: 'Friday' }] })
  await forgetWhatStoodThere()
  assert.match(JSON.stringify((await now(card.id)).more), /Ada/)
  for (const { id } of [card, other.card])
    await db()
      .update(cards)
      .set({ stoodAt: new Date(Date.now() - 25 * 3_600_000) })
      .where(eq(cards.id, id))
  await forgetWhatStoodThere()
  const after = await now(card.id)
  await forgetWhatStoodThere()
  assert.doesNotMatch(JSON.stringify(after), /Ada/)
  assert.match(JSON.stringify(after.more), /Look there first/)
  assert.deepEqual(
    [(await now(card.id)).n, (await now(other.card.id)).more],
    [after.n, [{ name: 'When', is: 'Friday' }]],
  )
  await assert.rejects(mine.do(yes(card)), { code: 'card-changed' })
})

test('a computer that never answers pressed nothing, and one that stops halfway may have', async () => {
  const [asleep, halfway] = [
    await waiting({ way: 'here', place: { device: 'mac', holds: 'one' } }),
    await waiting({ way: 'here', place: { device: 'mac', holds: 'two' } }),
  ]
  for (const { mine, card } of [asleep, halfway]) {
    await mine.do(yes(card))
    await over(card.id)
  }
  await sendDue({ ways: {}, givesUpAfter: 300 })
  await until(async () => (await now(halfway.card.id)).stands === 'sending')
  await halfway.mine.do({ do: 'begin', id: halfway.card.id, device: 'mac' })
  await until(async () => (await now(asleep.card.id)).stands === 'not-sent')
  await until(async () => (await now(halfway.card.id)).stands === 'unsure')
  await assert.rejects(
    asleep.mine.do({ do: 'begin', id: asleep.card.id, device: 'mac' }),
    fault('card-changed'),
    'waking up later presses nothing',
  )
})

test('they pressed it themselves while the card waited: it says so, and nobody presses it again', async () => {
  const { mine, card } = await waiting({ way: 'here', place: { device: 'mac', holds: 'one' } })
  await mine.do({ do: 'ended', id: card.id, device: 'mac', how: { is: 'no' } })
  assert.equal((await now(card.id)).stands, 'waiting', 'only “it’s there” counts without a yes')
  await mine.do({ do: 'ended', id: card.id, device: 'mac', how: { is: 'there' } })
  assert.equal((await now(card.id)).stands, 'sent')
  await mine.do(yes(card))
  assert.equal((await now(card.id)).stands, 'sent')
})

const ready = (words?: string) => ({
  do: 'ready' as const,
  id: crypto.randomUUID(),
  device: 'mac',
  holds: { id: 'held', app: 'WhatsApp', to: 'Mom', button: 'Send', ...(words && { words }) },
})
test('12: “send” for words in a box: one card, however often it’s asked for, and only Kakite’s own words come along', async () => {
  const { mine } = await waiting({}),
    ours = ready('I’m on my way home.'),
    [card] = await mine.do(ours)
  assert.deepEqual([card!.does, card!.words, card!.to], ['Send', 'I’m on my way home.', [{ name: 'Mom' }]])
  assert.deepEqual(card!.here, { device: 'mac', holds: 'held', inBox: true })
  assert.equal((await mine.do(ours))[0]!.n, card!.n)
  const [typed] = await mine.do(ready())
  assert.equal(typed!.words, 'What you wrote in WhatsApp')
  // The words are changed in that box, and not on the card.
  await assert.rejects(
    mine.do({ do: 'change', id: card!.id, print: card!.print, words: 'Never.' }),
    fault('card-changed'),
  )
  const other = await waiting({})
  await assert.rejects(other.mine.do(ours), 'and nobody else gets to see it')
})
