import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isToSign, offerSays, pickOffered, type Offered } from '../../src/now/offered.ts'
import { emptyHistory, record } from '../../src/now/offers.ts'

const DISCORD: Offered = { kind: 'app', app: 'discord' },
  GMAIL: Offered = { kind: 'typing', where: 'Gmail' }
test('small is why it’s there, and large is what it offers', () => {
  assert.deepEqual(offerSays(DISCORD), {
    why: 'You can sign here:',
    what: 'What did I miss?',
    isTheirs: true,
    never: 'Never in Discord',
    off: 'I won’t offer anything in Discord.',
  })
  assert.equal(offerSays({ kind: 'app', app: 'notes' }).why, 'In Notes')
  assert.equal(offerSays({ kind: 'app', app: 'notes' }).isTheirs, undefined)
  assert.equal(offerSays(GMAIL).why, 'You’re writing in Gmail')
  assert.ok([DISCORD, GMAIL].every(({ kind }) => isToSign(kind)))
})
test('62: one at a time, the first they haven’t had', () => {
  const fresh = emptyHistory('one')
  assert.equal(pickOffered(fresh, [DISCORD, GMAIL]), DISCORD)
  const had = record(fresh, { kind: 'app', app: 'discord' }, 'shown')
  assert.equal(pickOffered(had, [DISCORD, GMAIL]), GMAIL)
  assert.equal(pickOffered(record(had, { kind: 'typing' }, 'never'), [DISCORD, GMAIL]), undefined)
})
test('62: whoever signs in an app by themselves isn’t told about it', () => {
  const knows = record(emptyHistory('one'), { kind: 'app', app: 'discord' }, 'knows')
  assert.equal(knows.shown, 0)
  assert.equal(pickOffered(knows, [DISCORD]), undefined)
})
