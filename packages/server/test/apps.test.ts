import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MayDo, permissions, ToApps } from '@kakite/core/apps/app'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { appsOf, connectedOf, giveKeysBack } from '../src/connected.ts'
import { db } from '../src/db/index.ts'
import { asCard, sendDue, cardsOf } from '../src/cards.ts'
import { setStopped } from '../src/limits.ts'
import { cards, connected, givenBack, jobs, people } from '../src/db/schema.ts'
import { workDue } from '../src/agent/queue.ts'
import { jobsOf } from '../src/jobs.ts'
import { forBrain, readersOf } from '../src/job-words.ts'
import { may as decides, whosInIt } from '../src/kinds.ts'
import { atMost, isAllowed, isPublic } from '../src/public-fetch.ts'
import { seal, unseal } from '../src/seal.ts'
import { thingsOf } from '../src/things.ts'
import { call, haveThem, pretend, says } from './pretend.ts'
import { person } from './setup.ts'

const wait = (ms: number) =>
  new Promise((next) => {
    setTimeout(next, ms)
  })
async function over(id: string) {
  for (let i = 0; i < 300; i++) {
    await workDue()
    const [now] = await db().select().from(jobs).where(eq(jobs.id, id))
    if (now && now.stands !== 'going' && !now.heldBy) return now
    await wait(10)
  }
  return assert.fail('it never came')
}
const CHAT = {
  chat_make: { is: 'mine', does: () => ({ id: 'made-1' }) },
  chat_send: { is: 'others', to: ['to'], words: ['body'], does: () => ({ id: 'sent-1' }) },
  chat_read: { is: 'reads', does: () => ({ said: 'hello' }) },
}
const ask = async (
  owner: string,
  words = 'Do it',
  more: { signed?: boolean; example?: { id: string; n: number } } = {},
) => {
  const id = newId()
  await jobsOf(owner).do({ do: 'ask', id, words, device: 'here', can: [], zone: 'Africa/Lagos', ...more })
  return id
}
const send = () => call('chat_send', { to: 'maya@example.com', body: 'Hi' }, newId())
const mine = (owner: string) =>
  db().select().from(connected).where(eq(connected.owner, owner)).orderBy(connected.madeAt)
/** What the app's page sends them back with. */
const broughtBy = (to: string) => new URL(new URL(to).searchParams.get('back')!).search

test('only who began it can finish it, and what waited for the app goes on', async () => {
  const { there, thinks, did } = pretend(CHAT),
    a = await person(),
    b = await person()
  thinks.push(() => [call('connect_app', { app: 'chat' })])
  const job = await ask(a.id)
  assert.equal((await over(job)).shows.needs?.app, 'chat')
  const { to } = await appsOf(a.id).do({ do: 'connect', id: newId(), app: 'chat' }),
    brought = broughtBy(to!)
  there.set('ca_0', { ...there.get('ca_0')!, status: 'ACTIVE', who: 'a@example.com' })
  // Somebody sends their own link to another person, who then signs in with it.
  await assert.rejects(appsOf(b.id).do({ do: 'came', brought }), { code: 'link-not-yours' })
  assert.deepEqual([(await mine(b.id)).length, (await mine(a.id))[0]!.stands], [0, 'coming'])
  thinks.push(
    () => [call('chat_make', {})],
    () => [says('Made.')],
  )
  await appsOf(a.id).do({ do: 'came', brought })
  const [its] = await mine(a.id)
  assert.deepEqual([its!.stands, its!.account, its!.who, its!.link], ['works', 'ca_0', 'a@example.com', null])
  await over(job)
  assert.deepEqual(
    did.map(({ name }) => name),
    ['chat_make'],
  )
  // The way in is used up.
  await assert.rejects(appsOf(a.id).do({ do: 'came', brought }), { code: 'link-not-yours' })
})

test('they said no on its page, or it’s somebody else’s connection: nothing changes', async () => {
  const { there } = pretend(CHAT),
    a = await person()
  await haveThem(a.id, { stands: 'broken' })
  const [had] = await mine(a.id),
    { to } = await appsOf(a.id).do({ do: 'connect', id: had!.id, app: 'chat' })
  there.set('ca_0', { ...there.get('ca_0')!, status: 'FAILED' })
  await assert.rejects(appsOf(a.id).do({ do: 'came', brought: broughtBy(to!) }), { code: 'app-said-no' })
  const again = await appsOf(a.id).do({ do: 'connect', id: had!.id, app: 'chat' })
  there.set('ca_1', { ...there.get('ca_1')!, status: 'ACTIVE', user_id: 'somebody-else' })
  await assert.rejects(appsOf(a.id).do({ do: 'came', brought: broughtBy(again.to!) }), { code: 'app-said-no' })
  const [now] = await mine(a.id)
  assert.deepEqual([now!.stands, now!.account, now!.link], ['broken', had!.account, null])
})

test('always, ask me and never are kept', async () => {
  const { thinks, did } = pretend(CHAT),
    a = await person(),
    may = (to: Partial<MayDo>) => db().update(connected).set({ may: to }).where(eq(connected.owner, a.id))
  await haveThem(a.id)
  await may({ mine: 'never', others: 'never', reads: 'never' })
  thinks.push(
    () => [call('chat_make', {}), send(), call('chat_read', {})],
    () => [says('You don’t allow that.')],
  )
  const never = await over(await ask(a.id))
  assert.deepEqual([did.length, never.stands, (await db().select().from(cards)).length], [0, 'done', 0])
  assert.equal(JSON.stringify(never.heard).match(/not_allowed/g)!.length, 3)
  await may({ mine: 'ask', reads: 'ask' })
  thinks.push(
    () => [call('chat_make', {})],
    () => [call('chat_read', {})],
    () => [says('Done.')],
  )
  const id = await ask(a.id),
    asked = await over(id)
  assert.deepEqual([asked.stands, asked.shows.question?.may, did.length], ['asking', true, 0])
  await jobsOf(a.id).do({ do: 'say', id, words: 'Do it' })
  await over(id)
  assert.deepEqual(
    did.map(({ name }) => name),
    ['chat_make'],
    'looking is a question of its own',
  )
  await jobsOf(a.id).do({ do: 'say', id, words: 'No' })
  await over(id)
  assert.equal(did.length, 1)
  // An Always permission offers the countdown on this device. No device, no delivery.
  await may({ others: 'always' })
  thinks.push(() => [send()])
  await over(await ask(a.id))
  const [first] = await db().select().from(cards)
  assert.deepEqual([first!.stands, first!.leavesAt, asCard(first!).always, did.length], ['waiting', null, 0, 1])
  await beginAutomatic(a.id)
  // Signed and read once, or after it has read what somebody else wrote, it waits for them.
  thinks.push(() => [send()])
  await over(await ask(a.id, 'Tell Maya hi', { signed: true }))
  thinks.push(
    () => [call('chat_read', {})],
    () => [send()],
  )
  await may({ others: 'always', reads: 'always' })
  await over(await ask(a.id))
  assert.deepEqual(
    (await db().select().from(cards).orderBy(cards.madeAt)).map(({ stands, place }) => [stands, place.always === true]),
    [
      ['counting', true],
      ['waiting', true],
      ['waiting', false],
    ],
  )
})

async function beginAutomatic(owner: string) {
  const [card] = await db().select().from(cards).where(eq(cards.owner, owner))
  const [{ stands, leavesIn } = {}] = await cardsOf(owner).do({
    do: 'yes',
    cards: [{ id: card!.id, print: card!.print, attempt: card!.tries }],
  })
  assert.deepEqual([stands, leavesIn], ['counting', undefined])
}

test('“never” also holds for what was ready before, and what counts down already', async () => {
  const { thinks, did } = pretend(CHAT),
    a = await person(),
    may = (to: Partial<MayDo>) => db().update(connected).set({ may: to }).where(eq(connected.owner, a.id))
  await haveThem(a.id, { may: { others: 'always' } })
  thinks.push(() => [send()])
  await over(await ask(a.id))
  await beginAutomatic(a.id)
  await may({ others: 'never' })
  await db()
    .update(cards)
    .set({ leavesAt: new Date(Date.now() - 1) })
  await sendDue()
  for (let i = 0; i < 100; i++) {
    const [now] = await db().select().from(cards)
    if (!['counting', 'sending'].includes(now!.stands)) break
    await wait(10)
  }
  const [card] = await db().select().from(cards)
  assert.deepEqual([card!.stands, did.length], ['not-sent', 0])
  assert.match(card!.why!, /never/)
})

test('permanent deletion requires a decision, and inheriting removes every override', async () => {
  const a = await person()
  await haveThem(a.id, { may: { others: 'always', gone: 'never' } })
  const [app] = await connectedOf(a.id)
  const id = app!.id
  assert.deepEqual(permissions(JSON.parse('{"gone":"always","mine":"never"}')), { gone: 'ask', mine: 'never' })
  assert.equal(MayDo.safeParse({ ...app!.may, gone: 'always' }).success, false)
  assert.equal(ToApps.safeParse({ do: 'set', id, may: { gone: 'always' } }).success, false)
  await appsOf(a.id).do({ do: 'inherit', id })
  assert.deepEqual((await mine(a.id))[0]!.may, {})
  assert.equal((await connectedOf(a.id))[0]!.may.gone, 'ask')
})

test('switching to ask during an automatic countdown stops it until a new yes', async () => {
  const { thinks, did } = pretend(CHAT),
    a = await person()
  await haveThem(a.id, { may: { others: 'always' } })
  thinks.push(() => [send()])
  await over(await ask(a.id))
  await beginAutomatic(a.id)
  const [app] = await connectedOf(a.id)
  await appsOf(a.id).do({ do: 'set', id: app!.id, may: { others: 'ask' } })
  await db()
    .update(cards)
    .set({ leavesAt: new Date(Date.now() - 1) })
  await sendDue()
  for (let i = 0; i < 100; i++) {
    const [now] = await db().select().from(cards)
    if (now!.stands === 'not-sent') break
    await wait(10)
  }
  const [card] = await db().select().from(cards)
  assert.deepEqual([card!.stands, did.length], ['not-sent', 0])
  assert.match(card!.why!, /changed what I may do/)
})

test('an answer they signed was read once, so nothing goes by itself after it', async () => {
  const { thinks } = pretend(CHAT),
    a = await person()
  await haveThem(a.id, { may: { others: 'always' } })
  thinks.push(
    () => [call('ask_the_person', { question: 'Which Maya?', answers: [] })],
    () => [send()],
  )
  const id = await ask(a.id)
  await over(id)
  await jobsOf(a.id).do({ do: 'say', id, words: 'Maya Cole', signed: true })
  await over(id)
  assert.deepEqual(
    (await db().select().from(cards)).map(({ stands, place }) => [stands, place.always === true]),
    [['waiting', true]],
  )
})

const readers = (text: unknown) => readersOf({ to: text }, ['to'], '', []).map(({ name, address }) => [name, address])
test('who gets it, and who is in what it changes, stands on the card, whoever it is', () => {
  assert.deepEqual(readers('maya@a.com, "Cole, Tom" <tom@b.com>; sam@c.com'), [
    ['maya@a.com', undefined],
    ['Cole, Tom', 'tom@b.com'],
    ['sam@c.com', undefined],
  ])
  assert.deepEqual(readers('Cole, Maya <maya@a.com>, sam@c.com and all of us'), [
    ['Cole, Maya', 'maya@a.com'],
    ['sam@c.com', undefined],
    ['and all of us', undefined],
  ])
  assert.deepEqual(readers(['maya@a.com sam@c.com']), [
    ['maya@a.com', undefined],
    ['sam@c.com', undefined],
  ])
  const inputs = { people: [], place: [], changes: ['event_id'], to: [], about: [], words: [] },
    args = { event_id: 'e1' }
  const seen = (event: object, isPartly = false) => {
    const read = [JSON.parse(forBrain({ items: [event] }, {})) as unknown]
    const around = { read, known: '', hasRead: true, mine: ['own@a.com'], ...(isPartly && { partly: new Set(read) }) }
    return [
      decides({ is: 'mine', inputs }, args, around),
      whosInIt(inputs, args, around)
        .map(({ is }) => is)
        .join(' | '),
    ]
  }
  assert.deepEqual(seen({ id: 'e1', summary: 'Dentist', organizer: { self: true } }), ['go', ''])
  assert.deepEqual(seen({ id: 'e1', title: 'Team', members: [] }), ['go', ''])
  assert.deepEqual(
    seen({ id: 'e1', summary: 'Dinner' }),
    ['card', 'I couldn’t see if others are in it. They may be told.'],
    'it only said its name',
  )
  assert.deepEqual(
    seen({
      id: 'e1',
      summary: 'Dinner',
      attendees: [
        { email: 'me@a.com', self: true },
        { displayName: 'Maya', email: 'maya@a.com' },
        { email: 'tom@b.com' },
      ],
    }),
    ['card', 'Maya, tom@b.com'],
  )
  assert.deepEqual(
    seen({ id: 'e1', organizer: { self: true } }, true)[0],
    'card',
    'only some of it was asked for, so nobody being in there says nothing',
  )
  assert.deepEqual(seen({ id: 'e1', attendees: [] }, true), ['go', ''])
  assert.deepEqual(
    seen({ id: 'e1', summary: 'Dinner', organizer: { email: 'maya@a.com', displayName: 'Maya' } }),
    ['card', 'Maya'],
    'somebody else asked everybody',
  )
  assert.deepEqual(
    seen({ id: 'e1', owner: { name: 'Kemi', email: 'Own@a.com' }, members: [{ name: 'Kemi', email: 'own@a.com' }] }),
    ['go', ''],
    'an app that doesn’t say who they are',
  )
  assert.deepEqual(seen({ id: 'e1', owner: { name: 'Own' }, members: ['own@a.com', 'maya@a.com'] }), [
    'card',
    'maya@a.com, Own',
  ])
  assert.deepEqual(
    seen({
      id: 'e1',
      isOrganizer: true,
      organizer: { emailAddress: { name: 'Kemi', address: 'me@a.com' } },
      attendees: [],
    }),
    ['go', ''],
  )
  assert.deepEqual(
    seen({
      id: 'e1',
      attendees: [
        { displayName: 'Maya', email: 'maya@a.com' },
        { displayName: 'Maya', email: 'maya@b.com' },
        { displayName: 'Tom', email: 'tom@b.com' },
      ],
    })[1],
    'Maya (maya@a.com), Maya (maya@b.com), Tom',
  )
  const many = Array.from({ length: 900 }, (_, i) => ({ email: `somebody-with-a-long-name-${i}@example.com` })),
    [is, who] = seen({ id: 'e1', organizer: { self: true }, description: 'x'.repeat(30_000), attendees: many })
  assert.equal(is, 'card')
  assert.match(who!, /More people|I couldn’t see|more$/, 'too many to keep isn’t nobody')
})

test('two accounts of one app: it says which, or it isn’t done', async () => {
  const { thinks, did } = pretend(CHAT),
    a = await person()
  await haveThem(a.id, { called: 'Work' })
  await haveThem(a.id, { called: 'Home', account: 'ca_home' })
  thinks.push(
    () => [call('chat_make', {})],
    () => [call('chat_make', { kakite_account: 'Home' }, 'again')],
    () => [says('Done.')],
  )
  const now = await over(await ask(a.id))
  assert.equal(did.length, 1)
  assert.match(JSON.stringify(now.heard), /which_account/)
  assert.equal(now.steps[0]!.at, (await mine(a.id))[1]!.id)
})

test('matching read descriptions on two accounts retain both labels', async () => {
  const { thinks } = pretend(CHAT),
    a = await person()
  await haveThem(a.id, { called: 'Work' })
  await haveThem(a.id, { called: 'Home', account: 'ca_home' })
  thinks.push(
    () => [
      call('chat_read', { kakite_account: 'Work' }, 'first'),
      call('chat_read', { kakite_account: 'Home' }, 'second'),
    ],
    () => [says('Done.')],
  )
  const now = await over(await ask(a.id))
  assert.deepEqual(now.shows.looked?.map((item) => item.account).toSorted(), ['Home', 'Work'])
})

test('an app example stays with the selected account, even if a different label is suggested', async () => {
  const { thinks, did } = pretend(CHAT),
    a = await person()
  await haveThem(a.id, { called: 'Work' })
  await haveThem(a.id, { called: 'Home', account: 'ca_home' })
  const [, home] = await mine(a.id)
  const example = { id: home!.id, n: home!.n }
  thinks.push(
    () => [call('chat_read', { kakite_account: 'Work' })],
    () => [says('Done.')],
  )
  const now = await over(await ask(a.id, 'What’s new?', { example }))
  assert.equal(did.length, 1)
  assert.equal(now.steps[0]!.at, example.id)
  assert.equal(now.steps[0]!.account, 'Home')
  assert.equal(now.shows.looked?.[0]?.account, 'Home')
  await appsOf(a.id).do({ do: 'set', id: example.id, called: 'Personal' })
  const stale = await over(await ask(a.id, 'What’s new?', { example }))
  assert.equal(stale.stands, 'stuck')
  assert.equal(did.length, 1)
})

test('a key that nothing uses goes back, and one that something uses never does', async () => {
  const { there, givenBack: back } = pretend(CHAT),
    a = await person(),
    its = async () => (await mine(a.id)).filter(({ gone }) => !gone)
  await haveThem(a.id, { who: 'a@example.com', account: 'ca_old' })
  // The same account once more: the old key goes, and there's still one app.
  const { to } = await appsOf(a.id).do({ do: 'connect', id: newId(), app: 'chat' })
  there.set('ca_0', { ...there.get('ca_0')!, status: 'ACTIVE', who: 'a@example.com' })
  await appsOf(a.id).do({ do: 'came', brought: broughtBy(to!) })
  await giveKeysBack()
  assert.deepEqual([(await its()).map(({ account }) => account), back], [['ca_0'], ['ca_old']])
  // Disconnected, what they allowed there stays until they connect it again. With "forget" it doesn't.
  const [one] = await its()
  await appsOf(a.id).do({ do: 'set', id: one!.id, may: { others: 'never' } })
  await appsOf(a.id).do({ do: 'off', id: one!.id, forget: false })
  await giveKeysBack()
  assert.deepEqual(
    [(await its())[0]!.may, (await its())[0]!.account, back],
    [{ others: 'never' }, null, ['ca_old', 'ca_0']],
  )
  await appsOf(a.id).do({ do: 'off', id: one!.id, forget: true })
  assert.deepEqual(
    (await mine(a.id)).filter(({ id }) => id === one!.id).map(({ gone, may, who }) => [gone, may, who]),
    [[true, {}, null]],
  )
  // Whoever deletes their account leaves no key behind.
  await haveThem(a.id, { account: 'ca_last' })
  await db().delete(people).where(eq(people.id, a.id))
  await giveKeysBack()
  assert.deepEqual([back.at(-1), (await db().select().from(givenBack)).length], ['ca_last', 0])
})

const theCard = async () => (await db().select().from(cards))[0]!
test('Stop for apps holds for what they said yes to as well: nothing goes, the letter stays, and it goes once it may again', async () => {
  const { thinks, did } = pretend(CHAT),
    a = await person()
  await haveThem(a.id, { may: { others: 'always' } })
  thinks.push(() => [send()])
  await over(await ask(a.id))
  await beginAutomatic(a.id)
  await setStopped('composio', true)
  await db()
    .update(cards)
    .set({ leavesAt: new Date(Date.now() - 1) })
  await sendDue()
  for (let i = 0; i < 200 && (await theCard()).stands !== 'not-sent'; i++) await wait(10)
  const card = await theCard()
  assert.deepEqual([card.stands, card.words, did.length], ['not-sent', 'Hi', 0])
  assert.match(card.why ?? '', /right now, so nothing went out/)
  await setStopped('composio', false)
  await cardsOf(a.id).do({ do: 'yes', cards: [{ id: card.id, print: card.print }], old: false })
  await db()
    .update(cards)
    .set({ leavesAt: new Date(Date.now() - 1) })
  await sendDue()
  for (let i = 0; i < 200 && (await theCard()).stands !== 'sent'; i++) await wait(10)
  assert.deepEqual([(await theCard()).stands, did.length], ['sent', 1])
})

test('a card goes out from the account it was made for, or not at all', async () => {
  const { there, thinks, did } = pretend(CHAT),
    a = await person()
  const signInAs = async (who: string) => {
    await db().update(connected).set({ stands: 'broken' }).where(eq(connected.owner, a.id))
    const [had] = await mine(a.id),
      { to } = await appsOf(a.id).do({ do: 'connect', id: had!.id, app: 'chat' }),
      account = `ca_${there.size - 1}`
    there.set(account, { ...there.get(account)!, status: 'ACTIVE', who })
    await appsOf(a.id).do({ do: 'came', brought: broughtBy(to!) })
  }
  const sayYes = async () => {
    const [card] = await db().select().from(cards)
    await cardsOf(a.id).do({ do: 'yes', cards: [{ id: card!.id, print: card!.print }], old: false })
    await db()
      .update(cards)
      .set({ leavesAt: new Date(Date.now() - 1) })
    await sendDue()
    for (let i = 0; i < 100; i++) {
      const [now] = await db().select().from(cards)
      if (!['counting', 'sending'].includes(now!.stands)) return now!
      await wait(10)
    }
    return assert.fail('it never ended')
  }
  await haveThem(a.id, {
    who: 'work@example.com',
    called: 'Work',
    uses: ['your mail'],
    may: { others: 'ask', mine: 'always' },
  })
  thinks.push(() => [send()])
  await over(await ask(a.id))
  await signInAs('personal@example.com')
  const [now] = await mine(a.id)
  assert.deepEqual(
    [now!.who, now!.called, now!.uses, now!.may],
    ['personal@example.com', null, [], {}],
    'what was said about the other account isn’t about this one',
  )
  const refused = await sayYes()
  assert.deepEqual([refused.stands, did.length], ['not-sent', 0])
  assert.match(refused.why!, /personal@example\.com/)
  await signInAs('work@example.com')
  assert.deepEqual([(await sayYes()).stands, did.length], ['sent', 1])
})

test('online, a way in without proof of whose browser it was counts for nobody', async () => {
  const { there } = pretend(CHAT),
    a = await person(),
    { to } = await appsOf(a.id).do({ do: 'connect', id: newId(), app: 'chat' })
  there.set('ca_0', { ...there.get('ca_0')!, status: 'ACTIVE', who: 'b@example.com' })
  process.env.KAKITE_ADDRESS = 'https://kakite.example'
  try {
    await assert.rejects(appsOf(a.id).do({ do: 'came', brought: broughtBy(to!) }), { code: 'link-not-yours' })
  } finally {
    delete process.env.KAKITE_ADDRESS
  }
  assert.equal((await mine(a.id))[0]!.account, null)
})

test('a page on the web can’t make something go out by itself', async () => {
  const { thinks } = pretend(CHAT),
    a = await person()
  await haveThem(a.id, { may: { others: 'always' } })
  thinks.push(() => [{ type: 'web_search_call', id: 'ws_1', status: 'completed' }, send()])
  await over(await ask(a.id))
  assert.deepEqual(
    (await db().select().from(cards)).map(({ stands }) => stands),
    ['waiting'],
  )
})

const pieces = (many: number) => new Blob([new Uint8Array(many)]).stream().pipeThrough(atMost(100))
test('an answer that grows on the way is cut off', async () => {
  assert.equal((await new Response(pieces(100)).arrayBuffer()).byteLength, 100)
  await assert.rejects(new Response(pieces(101)).arrayBuffer())
})

test('nobody else’s app can be changed or seen', async () => {
  pretend(CHAT)
  const a = await person(),
    b = await person()
  await haveThem(a.id)
  const [{ id }] = (await mine(a.id)) as [{ id: string }]
  for (const asked of [
    { do: 'set', id, may: { others: 'always' } },
    { do: 'off', id, forget: true },
    { do: 'connect', id, app: 'chat' },
    { do: 'keep', id },
  ] satisfies ToApps[])
    await assert.rejects(appsOf(b.id).do(asked), { code: 'not-yours' })
  assert.deepEqual([(await connectedOf(b.id)).length, (await thingsOf(b.id).since(0)).apps.length], [0, 0])
  assert.doesNotMatch(
    JSON.stringify((await thingsOf(a.id).since(0)).apps),
    /ca_/,
    'its number at the service stays on the server',
  )
})

test('a key is locked, and only opens for the app it belongs to', () => {
  const locked = seal('my key', 'one')
  assert.ok(!locked.includes('my key'))
  assert.equal(unseal(locked, 'one'), 'my key')
  assert.throws(() => unseal(locked, 'two'))
})

test('no address leads into our own house', () => {
  for (const inside of [
    '127.0.0.1',
    '10.0.0.4',
    '172.18.0.2',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    '::',
    'fd00::1',
    'fe80::1',
    '::ffff:10.0.0.4',
    '64:ff9b::a00:4',
  ])
    assert.equal(isPublic(inside), false, inside)
  for (const outside of ['1.1.1.1', '2606:4700::1111']) assert.equal(isPublic(outside), true, outside)
  for (const no of [
    'http://example.com/',
    'https://user:pass@example.com/',
    'file:///etc/passwd',
    'https://127.0.0.1/',
    'https://[::1]/',
    'https://2130706433/',
  ])
    assert.equal(isAllowed(new URL(no)), false, no)
})
