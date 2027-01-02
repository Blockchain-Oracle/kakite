import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isToSign, marksTip, offerSays, pickOffered, writesIn, type Offered } from '../../src/now/offered.ts'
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
test('where they write is called what they call it', () => {
  assert.equal(writesIn({ app: 'gmail', name: 'mail.google.com' }), 'Gmail')
  assert.equal(writesIn({ name: 'www.example.com' }), 'example.com')
  assert.equal(writesIn({ name: 'Mail' }), 'Mail')
})
test('the tip names the key they really have', () => {
  assert.equal(marksTip(['⌥', 'Space']), 'Press ⌥ Space, and I’ll sign it.')
  // Their key does then what it always does with marked words, and not something of the tip's own.
  assert.equal(isToSign('marked'), false)
})
test('a date, a letter and a form are answered with yes, so there’s nothing to sign', () => {
  assert.ok(!isToSign('date') && !isToSign('letter') && !isToSign('form'))
})
