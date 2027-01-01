// "Tell me when the landlord writes." Whom a rule looks for, what counts as having written, and when it's told (rules 21 and 69).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Mine } from '../../src/apps/pages.ts'
import type { Message, Thread } from '../../src/inbox/thread.ts'
import {
  asDone,
  asTold,
  cameIn,
  cannotSee,
  isLookedFor,
  looksEvery,
  newsIn,
  lookoutOf,
  saysWatching,
  seenIn,
} from '../../src/kept/lookout.ts'
import { newThing, type Body, type Change } from '../../src/kept/thing.ts'
import type { Person } from '../../src/memory/keeping.ts'
import { orderIn } from '../../src/sentence/order-in.ts'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  GMAIL = id(1),
  SLACK = id(2),
  NOW = Date.parse('2026-12-30T17:48:00Z'),
  from = { at: '2026-12-01T10:00:00Z', by: 'sent' as const },
  place = (its: Partial<NonNullable<Body<'person'>['at']>[number]>) => ({
    app: 'Gmail',
    key: 'gmail',
    times: 1,
    last: from.at,
    ...its,
  }),
  person = (n: number, words: string, ...at: ReturnType<typeof place>[]): Person => ({
    id: id(n),
    words,
    body: { at, from },
  }),
  LANDLORD = person(10, 'Your landlord', place({ address: 'Rent@example.com' })),
  MAYA = person(
    11,
    'Maya Okafor',
    place({ app: 'Slack', key: 'slack', called: 'Maya', chat: 'D1/U1', account: 'Work' }),
  ),
  DAD = person(12, 'Dad', place({ app: 'WhatsApp', key: 'whatsapp', called: 'Papa' })),
  mine: Mine[] = [
    { id: GMAIL, app: 'gmail', mayRead: true },
    { id: SLACK, app: 'slack', mayRead: true },
  ],
  read = (said: string, have = mine) =>
    orderIn(said, { now: NOW, zone: 'Europe/London', mine: have, people: [LANDLORD, MAYA, DAD] })

test('said in many ways, it means one person, and any place where they write', () => {
  for (const said of [
    'Tell me when the landlord writes.',
    'Let me know when my landlord answers.',
    'Please tell me as soon as my landlord has written back to me.',
    'Notify me if there’s an email from my landlord.',
    'Tell me when I hear from the landlord.',
    'Look out for an answer from my landlord.',
  ])
    assert.deepEqual(read(said), { deed: 'lookout', with: { who: LANDLORD.id, in: [GMAIL, SLACK] } }, said)
  assert.deepEqual(read('Tell me every time Maya writes.')?.with, { who: MAYA.id, in: [GMAIL, SLACK], every: true })
  assert.deepEqual(read('Tell me when Maya writes in Slack.')?.with, {
    who: MAYA.id,
    in: [GMAIL, SLACK],
    only: [SLACK],
  })
  assert.deepEqual(read('Stop telling me when Maya writes.')?.with, { who: MAYA.id, in: [GMAIL, SLACK], stop: true })
  assert.equal(read('Tell me when the landlord writes.', [])?.with.in, 'gmail')
})
test('what isn’t about somebody writing, or about nobody they know, goes on to somebody who thinks', () => {
  for (const said of [
    'Tell me when Maya comes.',
    'Tell me when the seller writes.',
    'Tell me what the landlord wrote.',
    'Tell me when somebody writes.',
    'Tell Maya when I write.',
  ])
    assert.equal(read(said)?.deed === 'lookout', false, said)
})
test('an email can come into every mailbox, and a chat is only in its own account', () => {
  const two = [
    { id: GMAIL, app: 'gmail', label: 'Work' },
    { id: SLACK, app: 'slack', label: 'Work' },
    { id: id(3), app: 'slack', label: 'Club' },
    { id: id(4), app: 'notion' },
  ]
  assert.deepEqual(seenIn(LANDLORD, two), [{ at: GMAIL, address: 'rent@example.com' }])
  assert.deepEqual(seenIn(MAYA, two), [{ at: SLACK, chat: 'D1/U1' }])
  assert.equal(cannotSee(MAYA, two), undefined)
  assert.deepEqual(cannotSee(DAD, two), { says: 'I can’t look into WhatsApp. I only notice it in Gmail and Slack.' })
  assert.deepEqual(cannotSee(LANDLORD, [two[1]!]), { says: 'I can’t read your email yet.', connect: 'gmail' })
  // Written to in Slack before Kakite kept which chat that is.
  assert.equal(cannotSee(person(13, 'Sam', place({ app: 'Slack', key: 'slack', called: 'Sam' })), two), 'unknown')
})

const said = (its: Partial<Message>): Message => ({
    id: 'm1',
    by: { name: 'Rent', address: 'rent@example.com' },
    at: '2026-12-30T18:00:00Z',
    words: 'Hello',
    ...its,
  }),
  thread = (...all: Message[]): Thread => ({ id: 't1', at: GMAIL, app: 'gmail', said: all }),
  rent = { at: GMAIL, address: 'rent@example.com' }
test('only what came since then from that very person is it, and the newest one of it', () => {
  assert.equal(cameIn([thread(said({ at: '2026-12-30T17:00:00Z' }))], rent, NOW), undefined)
  assert.equal(cameIn([thread(said({ isMine: true }))], rent, NOW), undefined)
  assert.equal(cameIn([thread(said({ by: { name: 'Tola', address: 'tola@example.com' } }))], rent, NOW), undefined)
  assert.equal(cameIn([thread(said({}))], { ...rent, at: SLACK }, NOW), undefined)
  assert.deepEqual(cameIn([thread(said({}), said({ id: 'm2', at: '2026-12-30T18:05:00Z' }))], rent, NOW), {
    at: GMAIL,
    thread: 't1',
    last: 'm2',
    when: '2026-12-30T18:05:00Z',
  })
})

const came = { at: GMAIL, thread: 't1', last: 'm2', when: '2026-12-30T18:05:00Z' },
  kept = (more: Partial<Body<'lookout'>> = {}): Change =>
    newThing('lookout', 'Your landlord', { who: LANDLORD.id, since: new Date(NOW).toISOString(), ...more })
test('it’s told once, and then it’s over, unless it’s for every time', () => {
  assert.equal(newsIn(lookoutOf(kept())), undefined)
  assert.deepEqual(newsIn(lookoutOf(kept({ came }))), came)
  assert.equal(newsIn(lookoutOf(asTold(kept({ came })))), undefined)
  assert.equal(asDone(kept({ came })).gone, true)
  assert.equal(asDone(kept({ came, every: true })).gone, false)
  assert.equal(isLookedFor(lookoutOf(kept({ came }))), false)
  assert.equal(isLookedFor(lookoutOf(kept({ came, every: true }))), true)
})
test('whoever just asked waits for it now, and later it’s looked less often', () => {
  const times = [0, 5, 48, 24 * 10].map((hours) => looksEvery(NOW - hours * 3_600_000, NOW))
  assert.deepEqual(
    times.map((ms) => ms / 60_000),
    [5, 10, 30, 120],
  )
})
test('it says whom it means, in the middle of a sentence too', () => {
  assert.equal(saysWatching('Your landlord'), 'I’ll tell you when your landlord writes.')
  assert.equal(saysWatching('Maya', true), 'I’ll tell you every time Maya writes.')
})
