import assert from 'node:assert/strict'
import { test } from 'node:test'
import { everybodyIn, firstTimes, isOneLetter, whereEach } from '../../src/cards/together.ts'

const to = (name: string, more: object = {}) => ({
  to: [{ name }],
  app: 'Slack',
  words: 'Dinner at mine? Which evening can you come?',
  does: 'Send',
  stands: 'waiting' as const,
  ...more,
})
const three = [to('Daniel'), to('Maya'), to('Sam')]

test('the same words to several people in one app are one letter', () => {
  assert.equal(isOneLetter(three), true)
  assert.equal(everybodyIn(three), 'Daniel, Maya and Sam')
  assert.equal(whereEach(three), 'In Slack, each on their own')
  assert.equal(isOneLetter([to('Daniel')]), false)
})
test('whatever is different for one of them stands there by itself', () => {
  for (const more of [
    { app: 'Gmail' },
    { words: 'Dinner at mine on Sunday?' },
    { to: [{ name: 'Sam', address: 'sam@example.com', found: true }] },
    { to: [{ name: 'Sam' }, { name: 'Ben' }] },
    { stands: 'not-sent' },
    { stands: 'unsure' },
    { does: 'Invite' },
    { about: 'Dinner' },
    { more: [{ name: 'When', is: 'Sunday' }] },
    { doubt: {} },
  ])
    assert.equal(isOneLetter([...three.slice(0, 2), to('Sam', more)]), false, JSON.stringify(more))
  // They go out one after the other, and it stays one letter meanwhile.
  assert.equal(isOneLetter([to('Daniel', { stands: 'sent' }), to('Maya', { stands: 'sending' })]), true)
})
test('somebody they write to for the first time stands there in full', () => {
  const maya = to('Maya Lindqvist', {
    to: [{ name: 'Maya Lindqvist', called: 'Maya', address: 'maya@example.com', first: 'new' }],
  })
  assert.deepEqual(firstTimes([to('Daniel'), maya]), ['Maya: Maya Lindqvist · maya@example.com'])
})
