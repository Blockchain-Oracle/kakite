import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MyCard } from '../../src/kept/kept.ts'
import {
  buttonFor,
  howItGoes,
  isOnlyPressed,
  names,
  noteOf,
  stateOf,
  thrownAway,
  whereTo,
} from '../../src/cards/says.ts'

const AT = new Date()
AT.setHours(17, 49, 0, 0)
const card = (more: Partial<MyCard> = {}): MyCard => ({
  id: 'one',
  n: 1,
  attempt: 1,
  does: 'Send',
  app: 'Gmail',
  logo: 'gmail',
  to: [{ name: 'Dad', address: 'dad@example.com' }],
  words: 'I’ll be late.',
  print: 'print',
  stands: 'waiting',
  madeAt: AT.toISOString(),
  changedAt: AT.toISOString(),
  stoodAt: AT.toISOString(),
  ...more,
})

test('23: a card says where it goes, and which account only when they have two there', () => {
  assert.equal(whereTo(card()), 'dad@example.com')
  assert.equal(whereTo(card({ account: 'work' })), 'dad@example.com, from work')
  assert.equal(whereTo(card({ to: [{ name: 'Maya' }], app: 'WhatsApp' })), 'WhatsApp')
})
test('73: the first time the whole name stands there too, so a wrong one is seen', () => {
  const dad = { name: 'Peter Weber', address: 'dad@example.com', called: 'Dad' }
  const first = card({ to: [{ ...dad, first: 'wrote' }] })
  assert.equal(names(first), 'Dad')
  assert.equal(whereTo(first), 'Peter Weber · dad@example.com')
  assert.equal(noteOf(first), 'You’ve written to them there.')
  assert.equal(noteOf(card({ to: [{ ...dad, first: 'new' }] })), undefined)
  assert.equal(whereTo(card({ to: [dad] })), 'dad@example.com')
  assert.equal(
    whereTo(card({ to: [{ name: 'Peter Weber', called: 'Dad', first: 'new' }], app: 'Slack' })),
    'Peter Weber, Slack',
  )
  assert.equal(whereTo(card({ to: [{ name: 'dad@example.com', called: 'Dad', first: 'new' }] })), 'dad@example.com')
})
test('30: what’s gone for good is named on its button, and “send” or “delete” signed isn’t enough', () => {
  assert.equal(buttonFor('gone', 'Delete your last message'), 'Delete')
  assert.equal(buttonFor('gone', 'Remove Tola from the group'), 'Remove')
  assert.equal(buttonFor('gone', 'Cancel the dinner'), 'Do it')
  assert.equal(buttonFor('others', 'Delete your last message'), 'Do it')
  assert.match(isOnlyPressed({ does: 'Delete', forGood: true }), /“Keep it”/)
})
const stands = (is: MyCard['stands'], more: Partial<MyCard> = {}) => stateOf(card({ stands: is, ...more }))
test('the top of a card says where it stands, and nothing while it only waits for them', () => {
  assert.equal(stands('waiting'), undefined)
  assert.equal(stands('counting', { until: Date.now() + 5_000 }), 'Sending')
  assert.equal(stands('sending', { since: Date.now() - 1_000 }), 'Sending')
  assert.equal(stands('sending', { since: Date.now() - 20_000 }), 'Checking')
  assert.equal(stands('not-sent'), 'Not sent')
  assert.match(stands('sent')!, /^Sent, /)
  assert.match(stands('sent', { does: 'Do it' })!, /^Done, /)
})
test('30: when nobody knows if it went, they look first, and it never goes twice by itself', () => {
  assert.equal(stateOf(card({ stands: 'unsure' })), 'Not sure')
  assert.equal(noteOf(card({ stands: 'unsure' })), 'I’m not sure this was sent. Look before you send it again.')
  assert.equal(
    noteOf(card({ stands: 'not-sent', why: 'Only Daniel can write there.' })),
    'Only Daniel can write there.',
  )
  assert.equal(noteOf(card()), undefined)
})
test('30: a nod doesn’t send, it says how it goes', () => {
  assert.equal(howItGoes(card(), true), 'Sign “send the message”, and it goes.')
  assert.equal(howItGoes(card(), false), 'Press “Send”, and it goes.')
  assert.equal(howItGoes(card({ does: 'Do it' }), true), 'Press “Do it”, and it happens.')
  // What's gone for good is only pressed, so it never says to sign it.
  assert.match(howItGoes(card({ does: 'Delete', forGood: true }), true), /“Keep it”/)
})
test('what was thrown away says what’s true about it', () => {
  assert.equal(thrownAway(card()), 'Thrown away')
  assert.equal(thrownAway(card({ does: 'Delete', forGood: true })), 'I left it there')
})

test('another time for something they’re both in: who gets it, and afterwards who knows', () => {
  const moved = {
      name: 'Lunch with Maya',
      from: { at: '2026-12-31T12:00:00.000Z' },
      to: { at: '2026-12-31T13:00:00.000Z' },
      who: ['Maya Okafor'],
    },
    maya = { name: 'Maya Okafor', address: 'maya@example.com' },
    its = card({ does: 'Send', app: 'Google Calendar', to: [maya], moved })
  assert.equal(whereTo(its), 'gets the new time')
  assert.equal(stateOf({ ...its, stands: 'sent' }), 'Moved. Maya knows')
  const both = { ...its, to: [maya, { name: 'Sam Ito' }] }
  assert.equal(whereTo(both), 'get the new time')
  assert.equal(stateOf({ ...both, stands: 'sent' }), 'Moved. Maya and Sam know')
  // Nobody was told, so nobody knows.
  assert.equal(stateOf({ ...its, to: [], does: 'Do it', stands: 'sent' }), 'Moved')
})
