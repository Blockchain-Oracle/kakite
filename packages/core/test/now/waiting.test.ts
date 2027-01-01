import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Job } from '../../src/kept/job.ts'
import type { MyCard, Of } from '../../src/kept/kept.ts'
import { stackFrom, waitingForYou } from '../../src/now/waiting.ts'

/** Only what the counting looks at. */
const card = (its: { id: string; group?: string; stands: string; doubt?: object }) => its as unknown as MyCard,
  job = (id: string, stands: string) => ({ id, stands }) as Job,
  draft = { id: 'draft' } as Of<'note'>
test('one badge per decision, including an unresolved receipt, with no duplicates in recents', () => {
  const waiting = card({ id: 'a', group: 'ask', stands: 'waiting' })
  const receipt = card({ id: 'b', group: 'ask', stands: 'sent', doubt: {} })
  const done = card({ id: 'c', stands: 'sent' })
  const { items, count, asks, occupied } = waitingForYou(
    [waiting, receipt, done],
    [job('ask', 'asking'), job('other', 'stuck'), job('working', 'going')],
    [draft],
    [{ id: 'film' }],
    [{ id: 'draft' }],
  )
  assert.equal(count, 4)
  assert.equal(items[0]?.id, 'b')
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
