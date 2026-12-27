import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EARLIER_FOR_MS } from '../constants/mind.ts'
import { earlierNow, forgetEarlier, hearAnswer } from './earlier.ts'

const NOW = 1_797_800_000_000

test('an answer that grows stays one answer', () => {
  forgetEarlier()
  hearAnswer({ id: 'a', asked: 'When is your dentist?', answer: 'On' }, NOW)
  hearAnswer({ id: 'a', asked: 'When is your dentist?', answer: 'On Friday at 3 PM.' }, NOW + 10)
  assert.deepEqual(earlierNow(NOW + 20), [{ asked: 'When is your dentist?', answer: 'On Friday at 3 PM.' }])
})

test('only the last few, and only for a few minutes', () => {
  forgetEarlier()
  for (const id of ['a', 'b', 'c', 'd']) hearAnswer({ id, asked: id, answer: id }, NOW)
  assert.deepEqual(earlierNow(NOW + 1)?.map(({ asked }) => asked), ['b', 'c', 'd'])
  assert.equal(earlierNow(NOW + EARLIER_FOR_MS), undefined)
})
