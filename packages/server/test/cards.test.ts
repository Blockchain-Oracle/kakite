import assert from 'node:assert/strict'
import { test } from 'node:test'
import { couldBeSend, LEAVES_AFTER_MS, saidToCard, type Card } from '@kakite/core/cards/card'
import { newNote } from '@kakite/core/kept/thing'
import { eq, sql } from 'drizzle-orm'
import { asCard, askAfterLost, cardsOf, forgetWhatStoodThere, keepDrafts, sendDue, type NewCard } from '../src/cards.ts'
import { db } from '../src/db/index.ts'
import { cards } from '../src/db/schema.ts'
import { inTurn } from '../src/jobs.ts'
import { forgetReceipt } from '../src/receipts.ts'
import { asDraft, type Draft } from '../src/drafts.ts'
import { bringTogether, thingsOf } from '../src/things.ts'
import { tidyUp } from '../src/tidy.ts'
import { SaidNo, type Leaving, type WayOut } from '../src/ways-out.ts'
import { person } from './setup.ts'

const fault = (code: string) => ({ name: 'Fault', code })
const letter = {
  way: 'pretend',
  app: 'Pretend',
  to: [{ name: 'Maya' }],
  words: 'I’ll be ten minutes late.',
} satisfies NewCard
/** An app that writes down what it was given, and does what it's told with it. */
function app(go: WayOut['go'] = async () => ({ link: 'https://example.com/1' }), look?: WayOut['look']) {
  const got: Leaving[] = []
  return {
    got,
    ways: {
      pretend: {
        go: async (card: Leaving) => {
          got.push(card)
          return go(card)
        },
        ...(look && { look }),
      },
    },
  }
}
const now = async (id: string) => (await db().select().from(cards).where(eq(cards.id, id)))[0]!
/** The five seconds are over. `since` is how long ago. */
const over = (id: string, since = 1) =>
  db()
    .update(cards)
    .set({ leavesAt: new Date(Date.now() - since) })
    .where(eq(cards.id, id))
const until = async (is: () => Promise<boolean>) => {
  for (let i = 0; i < 200; i++) {
    if (await is()) return
    await new Promise((next) => {
      setTimeout(next, 10)
    })
  }
  assert.fail('it never came')
}
const yes = ({ id, print }: Card) => ({ do: 'yes' as const, cards: [{ id, print }] })
async function waiting(more: Partial<NewCard> = {}) {
  const { id } = await person(),
    mine = cardsOf(id),
    [card] = await mine.make([{ ...letter, ...more }])
  return { person: id, mine, card: card! }
}

const exact = ({ id, attempt, print }: Card) => ({ id, attempt, print })
const elapsed = (id: string, ms = LEAVES_AFTER_MS) =>
  db()
    .update(cards)
    .set({ stoodAt: new Date(Date.now() - ms) })
    .where(eq(cards.id, id))

test('answering a disputed word invalidates the running release and requires five new seconds', async () => {
  const { mine, card } = await waiting()
  const [first] = await mine.do({ do: 'yes', cards: [exact(card)] })
  await elapsed(card.id)
  const change = { do: 'clarify' as const, ...exact(first!), words: 'Monday', counting: true }
  const [fresh] = await mine.do(change)
  assert.equal(fresh!.stands, 'counting')
  assert.equal((await now(card.id)).leavesAt, null)
  await assert.rejects(mine.do(change), fault('card-changed'))
  await assert.rejects(mine.do({ do: 'release', cards: [exact(first!)] }), fault('card-changed'))
  await assert.rejects(mine.do({ do: 'release', cards: [exact(fresh!)] }), fault('card-changed'))
  await elapsed(card.id)
  await mine.do({ do: 'release', cards: [exact(fresh!)] })
  await assert.rejects(mine.do({ ...change, ...exact(fresh!) }), fault('card-changed'))
})
test('a sent message gets one separately approved correction on the same account, with no automatic permission', async () => {
  const who = await person(),
    mine = cardsOf(who.id)
  const place = {
    action: 'send',
    at: 'work',
    as: { label: 'Kemi' },
    args: { to: 'maya@example.com' },
    always: true,
    signed: 1,
    words: 'body',
  }
  const [card] = await mine.make([{ ...letter, way: 'app', place, words: 'Friday' }])
  const action = { do: 'correct' as const, ...exact(card!), words: 'Monday' }
  await assert.rejects(mine.do(action), fault('card-changed'))
  await db().update(cards).set({ stands: 'sent', link: 'https://example.com/1' }).where(eq(cards.id, card!.id))
  const [[a], [b]] = await Promise.all([mine.do(action), mine.do(action)])
  assert.equal(a!.id, b!.id)
  assert.notEqual(a!.id, card!.id)
  assert.equal(a!.correctionOf, card!.id)
  assert.equal(a!.stands, 'waiting')
  assert.deepEqual([a!.always, a!.link, a!.draft, a!.group], [undefined, undefined, undefined, undefined])
  const corrected = await now(a!.id)
  assert.deepEqual(corrected.place.as, place.as)
  assert.equal(corrected.place.at, 'work')
  assert.equal(corrected.place.always, undefined)
  assert.equal(corrected.leavesAt, null)
  assert.equal((await now(card!.id)).words, 'Friday')
  await assert.rejects(mine.do({ ...action, words: 'Saturday' }), fault('card-changed'))
  await assert.rejects(cardsOf((await person()).id).do(action), fault('not-yours'))
})

test('a silent window cannot send, and an old approval cannot release or cancel the next one', async () => {
  const { mine, card } = await waiting(),
    { got, ways } = app()
  const [first] = await mine.do({ do: 'yes', cards: [exact(card)] })
  const release = { do: 'release' as const, cards: [exact(first!)] }
  await assert.rejects(mine.do(release), fault('card-changed'))
  await elapsed(card.id)
  await sendDue({ ways })
  assert.equal((await now(card.id)).leavesAt, null)
  await elapsed(card.id, 60_000)
  await assert.rejects(mine.do(release), fault('card-changed'))
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'waiting')
  await assert.rejects(mine.do({ do: 'yes', cards: [exact(card)] }), fault('card-changed'))
  const [second] = await mine.do({ do: 'yes', cards: [exact(asCard(await now(card.id)))] })
  // A Gmail draft update changes the sync cursor, not the words or the approval.
  await db()
    .update(cards)
    .set({ n: second!.n + 1, draft: { id: 'mail', of: card.print } })
    .where(eq(cards.id, card.id))
  await elapsed(card.id)
  await mine.do({ do: 'stop', cards: release.cards })
  await assert.rejects(mine.do(release), fault('card-changed'))
  assert.equal(got.length, 0)
  const fresh = { do: 'release' as const, cards: [exact(second!)] }
  await mine.do(fresh)
  await assert.rejects(mine.do(fresh), fault('card-changed'))
  await Promise.all([sendDue({ ways }), sendDue({ ways })])
  await until(async () => (await now(card.id)).stands === 'sent')
  assert.equal(got.length, 1)
})

test('undoing one approval on another device prevents releasing the group', async () => {
  const { mine, card } = await waiting(),
    [other] = await mine.make([letter])
  const batch = (await mine.do({ do: 'yes', cards: [card, other!].map(exact) })).map(exact)
  await Promise.all(batch.map(({ id }) => elapsed(id)))
  await mine.do({ do: 'back', ids: [other!.id] })
  await assert.rejects(mine.do({ do: 'release', cards: batch }), fault('card-changed'))
  assert.equal((await now(card.id)).leavesAt, null)
  assert.deepEqual(
    (await mine.do({ do: 'stop', cards: batch })).map((c) => c.stands),
    ['waiting', 'waiting'],
  )
})

test('saved messages can fold only within the same original sign-in and single known recipient', async () => {
  const address = 'maya@example.org',
    place = { logo: 'gmail', at: 'connection', as: { at: 'first-login' }, args: { recipient_email: address } }
  const { card } = await waiting({ way: 'app', to: [{ name: 'Maya', address }], place })
  const sent = { ...(await now(card.id)), stands: 'sent' as const }
  const key = (change: Partial<typeof sent>) => asCard({ ...sent, ...change }).correspondence
  const group = key({})
  assert.ok(group)
  assert.equal(key({ account: 'Renamed', to: [{ name: address }] }), group)
  assert.ok(!JSON.stringify(asCard(sent)).includes('first-login'))
  assert.equal(
    key({ place: { ...place, destinations: ['mailTo'], args: { mailTo: ['Maya <maya@example.org>'] } } }),
    group,
  )
  for (const args of [
    { channel: 'c1', subject: address },
    { to: 'a%maya@example.org' },
    { to: address, bcc: 'copy@example.org' },
  ]) {
    assert.equal(key({ place: { ...place, args } }), undefined)
  }
  for (const change of [
    { owner: 'another' },
    { place: { ...place, as: { at: 'other-login' } } },
    { place: { ...place, at: 'other' } },
    { place: { ...place, logo: 'other' } },
    { to: [{ name: 'Maya', address: 'other@example.org' }], place: { ...place, args: { to: 'other@example.org' } } },
  ]) {
    assert.ok(key(change))
    assert.notEqual(key(change), group)
  }
  assert.equal(card.correspondence, undefined)
  assert.equal(key({ stands: 'unsure' }), undefined)
  assert.equal(key({ does: 'Do it' }), undefined)
  assert.equal(key({ place: { at: place.at } }), undefined)
  assert.equal(key({ way: 'here' }), undefined)
  for (const to of [[{ name: 'Maya' }], [{ name: address, found: true }], [{ name: address }, { name: 'Daniel' }]])
    assert.equal(key({ to }), undefined)
})

test('removing a receipt clears its contents across devices without undoing or repeating the send', async () => {
  const other = await person()
  for (const sibling of [false, true]) {
    const { id } = await person(),
      mine = cardsOf(id),
      { got, ways } = app()
    const group = crypto.randomUUID(),
      key = crypto.randomUUID()
    await inTurn(id, async ({ add }) =>
      add({
        id: group,
        asked: 'Write to Maya',
        stands: 'done',
        from: { device: 'test', can: [], zone: 'UTC', known: [], typed: letter.words },
        steps: [
          { id: 'message', card: key, says: 'Sent a letter', stands: 'waits' },
          ...(sibling ? [{ id: 'other', says: 'Moved dinner', stands: 'done' as const, canUndo: true }] : []),
        ],
      }),
    )
    const [card] = await mine.make([{ ...letter, group, id: key, place: { args: { words: letter.words } } }])
    await assert.rejects(forgetReceipt(id, card!), fault('card-changed'))
    await mine.do(yes(card!))
    await over(key)
    await sendDue({ ways })
    await until(async () => (await now(key)).stands === 'sent')
    const seen = asCard(await now(key))
    await assert.rejects(forgetReceipt(other.id, seen), fault('not-yours'))
    await assert.rejects(forgetReceipt(id, card!), fault('card-changed'))
    await assert.rejects(forgetReceipt(id, { ...seen, print: 'older' }), fault('card-changed'))
    const result = await forgetReceipt(id, seen)
    assert.equal(result.jobs.length, sibling ? 0 : 1)
    assert.equal((await forgetReceipt(id, seen)).cards[0]!.n, result.cards[0]!.n)
    const news = await thingsOf(id).since(seen.n),
      marker = news.cards[0]!
    assert.ok(marker.forgotten && marker.n > seen.n)
    assert.deepEqual(
      [marker.words, marker.to, marker.link, marker.app, (await now(key)).place],
      ['', [], undefined, undefined, { forgotten: true }],
    )
    const parent = (await thingsOf(id).since(0)).jobs.find((job) => job.id === group)!
    if (sibling) assert.equal(parent.steps[1]?.canUndo, true)
    else assert.deepEqual([parent.gone, parent.asked, parent.steps], [true, '', []])
    await mine.do({ do: 'undrop', id: key })
    await mine.do(yes(card!))
    await sendDue({ ways })
    assert.deepEqual([(await now(key)).stands, got.length], ['sent', 1])
  }
})

test('it waits five seconds, and one yes sends it once, from however many devices and programs', async () => {
  const { mine, card } = await waiting(),
    { got, ways } = app()
  await sendDue({ ways })
  assert.equal(got.length, 0, 'nothing goes without a yes')
  await Promise.all([mine.do(yes(card)), mine.do(yes(card)), mine.do(yes(card))])
  await sendDue({ ways })
  assert.equal(got.length, 0, 'and nothing before the five seconds are over')
  await over(card.id)
  await Promise.all(Array.from({ length: 6 }, () => sendDue({ ways })))
  await until(async () => (await now(card.id)).stands === 'sent')
  await mine.do(yes(card))
  await sendDue({ ways })
  assert.deepEqual([got.length, got[0]!.words, (await now(card.id)).link], [1, letter.words, 'https://example.com/1'])
})

test('taking it back and sending it at the same moment: one of them has it, never both', async () => {
  for (let i = 0; i < 25; i++) {
    const { mine, card } = await waiting(),
      { got, ways } = app()
    await mine.do(yes(card))
    await over(card.id)
    const [[after]] = await Promise.all([mine.do({ do: 'back', ids: [card.id] }), sendDue({ ways })])
    if (after!.stands === 'waiting') {
      await sendDue({ ways })
      assert.equal(got.length, 0)
    } else {
      await until(async () => (await now(card.id)).stands === 'sent')
      assert.equal(got.length, 1)
    }
  }
})

test('a guest signs in while it is on its way: the answer still finds it, and it never goes twice', async () => {
  const guest = await person({ guest: true }),
    account = await person(),
    { promise, resolve: answer } = Promise.withResolvers<{ link: string }>(),
    { got, ways } = app(() => promise)
  const [card] = await cardsOf(guest.id).make([letter])
  await cardsOf(guest.id).do(yes(card!))
  await over(card!.id)
  await sendDue({ ways })
  await until(async () => got.length === 1)
  await bringTogether(guest.id, account.id)
  answer({ link: 'https://example.com/1' })
  await until(async () => (await now(card!.id)).stands === 'sent')
  await cardsOf(account.id).do(yes(card!))
  await sendDue({ ways })
  assert.deepEqual([got.length, (await now(card!.id)).owner], [1, account.id])
})

test('a yes is for exactly the words they saw', async () => {
  const { mine, card } = await waiting()
  const [changed] = await mine.do({ do: 'change', id: card.id, print: card.print, words: 'I’m not coming.' })
  await assert.rejects(mine.do(yes(card)), fault('card-changed'))
  await assert.rejects(mine.do({ do: 'change', id: card.id, print: card.print, words: 'Third' }), fault('card-changed'))
  assert.equal((await now(card.id)).stands, 'waiting')
  assert.equal((await mine.do(yes(changed!)))[0]!.stands, 'counting')
})

test('of a few answers only the one on the card goes, and what was filled in stays in it', async () => {
  const answers = [
      { says: 'Yes', words: 'Yes, it costs [how much?].' },
      { says: 'No', words: 'No, sorry.' },
    ],
    { mine, card } = await waiting({ words: answers[0]!.words, answers }),
    { got, ways } = app()
  assert.deepEqual(card.answers, answers)
  await assert.rejects(mine.do(yes(card)), fault('card-gap'))
  const [filled] = await mine.do({ do: 'change', id: card.id, print: card.print, words: 'Yes, it costs 20 euros.' })
  const [other] = await mine.do({ do: 'change', id: card.id, print: filled!.print, words: 'No, sorry.' })
  assert.deepEqual(
    [other!.words, other!.answers],
    ['No, sorry.', [{ says: 'Yes', words: 'Yes, it costs 20 euros.' }, answers[1]]],
  )
  // A yes to the one before isn't a yes to this one.
  await assert.rejects(mine.do(yes(filled!)), fault('card-changed'))
  await mine.do(yes(other!))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'sent')
  assert.deepEqual(
    [got.map(({ words }) => words), JSON.stringify(got).includes('20 euros'), (await now(card.id)).answers],
    [['No, sorry.'], false, []],
  )
})

test('of several together, all or none get the yes', async () => {
  const { person: id, mine, card } = await waiting(),
    [other] = await cardsOf(id).make([letter])
  await assert.rejects(
    mine.do({
      do: 'yes',
      cards: [
        { id: card.id, print: card.print },
        { id: other!.id, print: 'old' },
      ],
    }),
    fault('card-changed'),
  )
  assert.deepEqual([(await now(card.id)).stands, (await now(other!.id)).stands], ['waiting', 'waiting'])
})

test('no answer: it isn’t sure, it never sends again, and an answer that comes late still counts', async () => {
  const { promise, resolve: answer } = Promise.withResolvers<{ link: string }>()
  const { mine, card } = await waiting(),
    { got, ways } = app(() => promise)
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways, givesUpAfter: 20 })
  await until(async () => (await now(card.id)).stands === 'unsure')
  await mine.do(yes(card))
  await sendDue({ ways, givesUpAfter: 20 })
  assert.equal(got.length, 1)
  answer({ link: 'https://example.com/late' })
  await until(async () => (await now(card.id)).stands === 'sent')
})

test('the app says no: nothing left, and it says why', async () => {
  const { mine, card } = await waiting(),
    { ways } = app(async () => {
      throw new SaidNo('There’s no such address.')
    })
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  assert.equal((await now(card.id)).why, 'There’s no such address.')
})

test('the program stopped halfway: it’s looked for, and never sent again', async () => {
  for (const [is, stands] of [
    [{ link: 'https://example.com/there' }, 'sent'],
    [undefined, 'unsure'],
  ] as const) {
    const { card } = await waiting(),
      { got, ways } = app(undefined, async () => is)
    await db()
      .update(cards)
      .set({ stands: 'sending', tries: 1, stoodAt: new Date(Date.now() - 1_000) })
      .where(eq(cards.id, card.id))
    await sendDue({ ways })
    await askAfterLost({ ways, lostAfter: 500 })
    assert.deepEqual([(await now(card.id)).stands, got.length], [stands, 0])
  }
})

test('our server was away: it doesn’t go out late', async () => {
  const { mine, card } = await waiting(),
    { got, ways } = app()
  await mine.do(yes(card))
  await over(card.id, 3_600_000)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  assert.equal(got.length, 0)
})

test('one from another day is asked about once more', async () => {
  const { mine, card } = await waiting()
  await db()
    .update(cards)
    .set({ changedAt: new Date(Date.now() - 24 * 3_600_000) })
    .where(eq(cards.id, card.id))
  await assert.rejects(mine.do(yes(card)), fault('card-old'))
  assert.equal((await mine.do({ ...yes(card), old: true }))[0]!.stands, 'counting')
})

test('nobody sees, sends or changes somebody else’s card', async () => {
  const { card } = await waiting(),
    other = await person(),
    theirs = cardsOf(other.id)
  for (const what of [
    yes(card),
    { do: 'back' as const, ids: [card.id] },
    { do: 'change' as const, id: card.id, print: card.print, words: 'Mine now' },
    { do: 'drop' as const, id: card.id },
  ])
    await assert.rejects(theirs.do(what), fault('not-yours'))
  assert.deepEqual(
    [(await thingsOf(other.id).since(0)).cards.length, (await now(card.id)).stands, (await now(card.id)).words],
    [0, 'waiting', letter.words],
  )
})

test('cards and notes share one count, no change is missed, and a guest’s come along', async () => {
  const guest = await person({ guest: true }),
    account = await person(),
    theirs = cardsOf(guest.id)
  await Promise.all(
    Array.from({ length: 12 }, async (_, i) =>
      i % 2 ? thingsOf(account.id).save([newNote(`note ${i}`)]) : cardsOf(account.id).make([letter]),
    ),
  )
  const all = await thingsOf(account.id).since(0)
  assert.deepEqual(
    [...all.things, ...all.cards].map(({ n }) => n).toSorted((a, b) => a - b),
    Array.from({ length: 12 }, (_, i) => i + 1),
  )
  const [card] = await theirs.make([{ ...letter, words: 'From the guest' }])
  await bringTogether(guest.id, account.id)
  const moved = await thingsOf(account.id).since(all.n)
  assert.deepEqual([moved.cards.map(({ words }) => words), moved.n], [['From the guest'], all.n + 1])
  assert.equal((await cardsOf(account.id).do(yes(card!)))[0]!.stands, 'counting')
})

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

test('only “send” is a yes', () => {
  for (const said of [
    'Send.',
    'send it',
    'Yes, send it!',
    'Send them all'.replace(' all', ''),
    'Send all of them',
    'OK send',
    'Send it now please',
  ])
    assert.equal(saidToCard(said), 'send', said)
  for (const said of [
    'Don’t send it',
    'Do not send',
    'Looks good',
    'Yes',
    'OK',
    'Send it tomorrow',
    'Send it to Sam',
    'Did you send it?',
    'I send',
    'Not send',
    'Shorter',
    'Sent',
  ])
    assert.notEqual(saidToCard(said), 'send', said)
  for (const said of ['Stop', 'Take it back', 'No, wait', 'Don’t send it']) assert.equal(saidToCard(said), 'back', said)
  // What the reader really made of people signing it, on 29 December. Only with the card in front of them.
  for (const said of [
    'Send him now.',
    "I'll send it to you.",
    'Send her.',
    'Send it to her.',
    'Send your message.',
    "I'm going to send it to you.",
    'Yes, send him.',
    'Yes, send it to him.',
  ]) {
    assert.equal(saidToCard(said, true), 'send', said)
    assert.notEqual(saidToCard(said), 'send', said)
  }
  for (const said of [
    "Don't send him.",
    "Don't send her.",
    'Do not send it to him.',
    "I don't send them to you.",
    'Wait a minute.',
    'Wait, stop!',
  ])
    assert.equal(saidToCard(said, true), 'back', said)
  for (const said of [
    'Send your comments.',
    'You need to send her.',
    'I sent it to her.',
    'Send.',
    "I'll send it to her.",
    'OK, please just send all of them now, please.',
  ])
    assert.ok(couldBeSend(said), said)
  for (const said of [
    "Don't send him.",
    'Shorter.',
    "Tell Maya I'll send it to her tomorrow after work.",
    'Thank you.',
  ])
    assert.ok(!couldBeSend(said), said)
  for (const said of [
    'She sent him.',
    "I'll send it to you tomorrow.",
    'Send it to Sam.',
    'Did you send it?',
    "That's it.",
    'It looks good.',
    'Send him a heck.',
    'I look good.',
    'Not yet',
  ])
    assert.equal(saidToCard(said, true), undefined, said)
})

/* ---------- in the app's own drafts ---------- */

test('a letter that waits lies in their drafts once, follows what they change, and is gone when it went', async () => {
  const there = new Map<string, string>(),
    drafts = {
      async keep({ words, print, draft }: Leaving, isWanted: boolean): Promise<Draft | null> {
        if (draft?.id) there.delete(draft.id)
        if (!isWanted) return null
        const id = `d${there.size}-${words}`
        there.set(id, words)
        return { of: print, id }
      },
      changed: async () =>
        there.has('theirs')
          ? { why: 'You changed it there.', draft: { none: true, isTheirs: true, id: 'theirs' } }
          : undefined,
    },
    ways = { app: { go: async () => ({}), drafts } }
  const { mine, card } = await waiting({ way: 'app' }),
    look = async () => {
      await db()
        .update(cards)
        .set({ stoodAt: new Date(Date.now() - 60_000), changedAt: new Date(Date.now() - 60_000) })
        .where(eq(cards.id, card.id))
      await Promise.all([keepDrafts(ways), keepDrafts(ways), keepDrafts(ways)])
      return [...there.values()]
    }
  await keepDrafts(ways)
  assert.equal(there.size, 0, 'not while they may still change it')
  assert.deepEqual(await look(), [letter.words])
  assert.deepEqual(await look(), [letter.words])
  const [changed] = await mine.do({ do: 'change', id: card.id, print: card.print, words: 'Five minutes.' })
  assert.deepEqual(await look(), ['Five minutes.'])
  // They made it better there. Then the old one isn't sent before they've heard that.
  there.set('theirs', 'Better.')
  await mine.do(yes(changed!))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  assert.equal((await now(card.id)).why, 'You changed it there.')
  assert.equal((await look()).length, 2, 'what’s theirs is left alone')
  await db().update(cards).set({ draft: null }).where(eq(cards.id, card.id))
  there.clear()
  assert.deepEqual(await look(), ['Five minutes.'])
  await mine.do(yes(changed!))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'sent')
  assert.deepEqual(await look(), [])
  assert.equal((await now(card.id)).draft, null)
})

test('when nobody can look at the draft, it isn’t sent before they’ve heard that, and one that was perhaps made is never made twice', async () => {
  let made = 0,
    sent = 0,
    isDead = true,
    finds: { why: string; draft: Draft } | undefined
  const drafts = {
      async keep({ draft, print }: Leaving, isWanted: boolean, begins: () => Promise<boolean>): Promise<Draft | null> {
        if (draft?.making) return isWanted ? { none: true } : null
        if (!isWanted) return null
        if (!(await begins())) throw new Error('somebody else is at it')
        made += 1
        if (isDead) throw new Error('this program stopped')
        return { of: print, id: 'd1' }
      },
      changed: async () => {
        if (finds) return finds
        throw new Error('nobody knows')
      },
    },
    ways = {
      app: {
        go: async () => {
          sent += 1
          return {}
        },
        drafts,
      },
    }
  const { mine, card } = await waiting({ way: 'app' }),
    look = async () => {
      await db()
        .update(cards)
        .set({
          draft: sql`${cards.draft} - 'until'`,
          stoodAt: new Date(Date.now() - 60_000),
          changedAt: new Date(Date.now() - 60_000),
        })
        .where(eq(cards.id, card.id))
      await keepDrafts(ways)
    }
  await look()
  await look()
  await look()
  assert.equal(made, 1)
  assert.equal((await now(card.id)).draft?.none, true)
  isDead = false
  await db().update(cards).set({ draft: null }).where(eq(cards.id, card.id))
  await look()
  assert.equal((await now(card.id)).draft?.id, 'd1')
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  assert.match((await now(card.id)).why!, /couldn’t look/)
  assert.equal(sent, 0)
  // They sent it from there after hearing that. The next yes looks again, and sees it.
  finds = { why: 'It isn’t there any more. Did you send it from there?', draft: { none: true } }
  const { draft: told } = await now(card.id)
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  assert.match((await now(card.id)).why!, /Did you send it/)
  assert.equal(sent, 0)
  finds = undefined
  await db().update(cards).set({ draft: told }).where(eq(cards.id, card.id))
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'sent')
  assert.equal(sent, 1)
})

test('nothing of a letter is lost on its way to the drafts, or it isn’t made', () => {
  const none = { people: [], place: [], changes: [], to: [], about: [], words: [] },
    action = {
      name: 'MAIL_MAKE_DRAFT',
      app: 'mail',
      description: '',
      tags: [],
      print: '',
      takes: {
        properties: {
          recipient: { type: 'string' },
          copies: { type: 'array' },
          body: { type: 'string' },
          thread_id: { type: 'string' },
        },
        required: ['recipient'],
      },
    }
  const make = (args: Record<string, unknown>) =>
    asDraft(
      { words: 'New words', place: { args, words: 'message_body' } },
      { ...none, to: ['to', 'copies'], words: ['message_body'] },
      { action, kind: { is: 'mine', inputs: { ...none, to: ['recipient', 'copies'], words: ['body'] } } },
    )
  assert.deepEqual(make({ to: ['maya@example.com'], message_body: 'Old words', thread_id: 't1', is_html: false }), {
    recipient: 'maya@example.com',
    body: 'New words',
    thread_id: 't1',
  })
  assert.deepEqual(make({ to: 'maya@example.com', copies: 'sam@example.com' }), {
    recipient: 'maya@example.com',
    copies: ['sam@example.com'],
    body: 'New words',
  })
  assert.equal(make({ to: 'maya@example.com', secret_copy: 'sam@example.com' }), undefined)
  assert.equal(make({ to: ['maya@example.com', 'sam@example.com'] }), undefined)
  assert.equal(make({ thread_id: 't1' }), undefined)
})

test('what they threw away can come back for a moment, and a day later nothing of it is left', async () => {
  const { person: id, mine, card } = await waiting({ more: [{ name: 'Where', is: 'Office' }] })
  await mine.do({ do: 'drop', id: card.id })
  assert.equal((await mine.do({ do: 'undrop', id: card.id }))[0]!.stands, 'waiting')
  await mine.do({ do: 'drop', id: card.id })
  await tidyUp()
  assert.equal((await now(card.id)).words, letter.words)
  await db()
    .update(cards)
    .set({ stoodAt: new Date(Date.now() - 25 * 3_600_000) })
    .where(eq(cards.id, card.id))
  const { n } = await now(card.id)
  await tidyUp()
  const left = await now(card.id)
  assert.deepEqual([left.words, left.to, left.more, left.place, left.stands], ['', [], [], {}, 'gone'])
  // Their other devices hear of it, once.
  assert.equal((await thingsOf(id).since(n)).cards.length, 1)
  await tidyUp()
  assert.equal((await now(card.id)).n, left.n)
  assert.equal((await mine.do({ do: 'undrop', id: card.id }))[0]!.stands, 'gone')
})

test('nothing of it is left either when it also lay in their drafts, however that ended', async () => {
  const word = 'a-word-of-theirs',
    DAY_AGO = new Date(Date.now() - 25 * 3_600_000),
    place = { action: 'GMAIL_SEND_EMAIL', args: { body: word, to: word }, at: 'an-app', as: { who: 'x', at: 'y' } }
  // They changed it there. They disconnected the app. It couldn't be taken out, three times. And one that's still to be taken out.
  for (const [draft, waits] of [
    [{ id: 'one', link: word, none: true, isTheirs: true }, false],
    [{ none: true }, false],
    [{ id: 'one', link: word, tries: 3 }, false],
    [{ id: 'one', tries: 1 }, true],
  ] as const) {
    const { mine, card } = await waiting({ way: 'app', words: word, about: word, account: word })
    await mine.do({ do: 'drop', id: card.id })
    await db()
      .update(cards)
      .set({ place, draft: draft as never, why: word, stoodAt: DAY_AGO })
      .where(eq(cards.id, card.id))
    await tidyUp()
    const left = await now(card.id)
    assert.ok(!JSON.stringify(left).includes(word), JSON.stringify(left))
    assert.deepEqual([left.place, left.draft], waits ? [{ at: place.at, as: place.as }, draft] : [{}, null])
    if (!waits) continue
    // Once it's out of there, where it was goes too.
    await db().update(cards).set({ draft: null, stoodAt: DAY_AGO }).where(eq(cards.id, card.id))
    await tidyUp()
    assert.deepEqual((await now(card.id)).place, {})
  }
})
