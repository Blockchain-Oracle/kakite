import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newNote } from '@kakite/core/kept/thing'
import { eq } from 'drizzle-orm'
import { asCard, type Row } from '../src/cards/row.ts'
import { askAfterLost, sendDue } from '../src/cards/out.ts'
import { cardsOf } from '../src/cards/yes.ts'
import { db } from '../src/db/index.ts'
import { cards } from '../src/db/schema.ts'
import { inTurn } from '../src/kept/jobs.ts'
import { forgetReceipt } from '../src/receipts.ts'
import { bringTogether, thingsOf } from '../src/things.ts'
import { Refused, SaidNo } from '../src/ways-out.ts'
import { person } from './setup.ts'
import { fault, letter, app, now, over, until, yes, waiting, exact, elapsed } from './card-ready.ts'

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
  const key = (change: Partial<Row>) => asCard({ ...sent, ...change }).correspondence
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

test('one letter to several people changes for all of them at once, or for none', async () => {
  const { mine, card } = await waiting(),
    [other] = await mine.make([{ way: 'app', app: 'Gmail', to: [{ name: 'Maya' }], words: card.words, place: {} }]),
    to = { do: 'change' as const, id: card.id, print: card.print, words: 'Dinner at eight?' }
  await assert.rejects(mine.do({ ...to, also: [{ id: other!.id, print: 'an old one' }] }), fault('card-changed'))
  assert.deepEqual([(await now(card.id)).words, (await now(other!.id)).words], [card.words, card.words])
  const all = await mine.do({ ...to, also: [{ id: other!.id, print: other!.print }] })
  assert.deepEqual(
    all.map(({ words }) => words),
    [to.words, to.words],
  )
  const [first, second] = all,
    also = [{ id: second!.id, attempt: second!.attempt }]
  const gone = await mine.do({ do: 'drop', id: first!.id, attempt: first!.attempt, also })
  assert.deepEqual(
    gone.map(({ stands }) => stands),
    ['gone', 'gone'],
  )
  const back = await mine.do({ do: 'undrop', id: first!.id, also: [{ id: second!.id }] })
  assert.deepEqual(
    back.map(({ stands }) => stands),
    ['waiting', 'waiting'],
  )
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
  // That can have been a slip, so they may send it again as it is.
  assert.equal(asCard(await now(card.id)).refused, undefined)
})

test('the app doesn’t want it as it is: the card knows, until it’s let out again', async () => {
  const { mine, card } = await waiting(),
    { ways } = app(async () => {
      throw new Refused('Only Daniel can write there.')
    })
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  const its = asCard(await now(card.id))
  assert.deepEqual([its.refused, its.why], [true, 'Only Daniel can write there.'])
  const [again] = await mine.do(yes(its))
  assert.deepEqual([again!.stands, again!.refused], ['counting', undefined])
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
