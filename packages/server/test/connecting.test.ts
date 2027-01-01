// Connecting an app and leaving it again: who may finish it, and where its key goes.
import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ToApps } from '@kakite/core/apps/app'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { appsOf, connectedOf } from '../src/apps/connected.ts'
import { giveKeysBack } from '../src/apps/by-itself.ts'
import { db } from '../src/db/index.ts'
import { givenBack, people } from '../src/db/schema.ts'
import { atMost, isAllowed, isPublic } from '../src/public-fetch.ts'
import { seal, unseal } from '../src/seal.ts'
import { thingsOf } from '../src/things.ts'
import { call, haveThem, pretend, says } from './pretend.ts'
import { person } from './setup.ts'

import { over, CHAT, ask, mine, broughtBy } from './in-apps.ts'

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
test('rules 75 and 80: a message for an app nobody can connect comes back as words to take there, and on a Mac it’s written there', async () => {
  const { id } = await person(),
    late = { app: 'whatsapp', to: 'Dad', words: 'I’ll be late.' }
  const { thinks } = pretend(CHAT)
  thinks.push(() => [call('connect_app', late)])
  const inAPage = await over(await ask(id))
  assert.equal(inAPage.stands, 'asking')
  assert.deepEqual(inAPage.shows.needs, {
    app: 'whatsapp',
    name: 'whatsapp',
    for: { to: 'Dad', words: 'I’ll be late.' },
    byHand: true,
  })
  thinks.push(
    () => [call('connect_app', late)],
    () => [says('I can’t get in there.')],
  )
  const onAMac = await over(await ask(id, 'Do it', { can: ['use'] }))
  assert.equal(onAMac.shows.needs, undefined)
  thinks.push(() => [call('connect_app', { ...late, app: 'gmail' })])
  const canBe = await over(await ask(id))
  assert.deepEqual(canBe.shows.needs, { app: 'gmail', name: 'gmail', for: { to: 'Dad', words: 'I’ll be late.' } })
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
  const [{ id }] = (await mine(a.id)) as unknown as [{ id: string }]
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
