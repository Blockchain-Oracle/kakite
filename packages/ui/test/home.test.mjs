import assert from 'node:assert/strict'
import test from 'node:test'
import { stackFrom, waitingForYou } from '../src/data/home-pile.ts'

test('one badge per decision, including an unresolved receipt, with no duplicates in recents', () => {
  const waiting = { id: 'a', group: 'ask', stands: 'waiting' }
  const receipt = { id: 'b', group: 'ask', stands: 'sent', doubt: {} }
  const done = { id: 'c', stands: 'sent' }
  const { items, count, asks, occupied } = waitingForYou(
    [waiting, receipt, done],
    [
      { id: 'ask', stands: 'asking' },
      { id: 'other', stands: 'stuck' },
      { id: 'working', stands: 'going' },
    ],
    [{ id: 'draft' }],
    [{ id: 'film' }],
    [{ id: 'draft' }],
  )
  assert.equal(count, 4)
  assert.equal(items[0].id, 'b')
  assert.deepEqual(asks, ['ask', 'other'])
  assert.deepEqual([...occupied], ['ask', 'a', 'b', 'other', 'draft', 'film'])
  assert.equal(stackFrom(items, 'a')[0], items[0])
  assert.deepEqual(
    stackFrom(items, 'film').map((i) => i.id),
    ['film', 'b', 'other', 'draft'],
  )
  assert.deepEqual(stackFrom(items, undefined), [])
  assert.deepEqual(stackFrom(items, 'c'), [])
})
