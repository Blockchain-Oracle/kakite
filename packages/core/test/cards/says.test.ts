import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MyCard } from '../../src/kept/kept.ts'
import { noteOf, stateOf, whereTo } from '../../src/cards/says.ts'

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
