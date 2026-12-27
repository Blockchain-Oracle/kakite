import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daysIn } from './days.ts'

/** A Saturday. */
const today = '2026-12-26'
const from = (text: string) => daysIn(text, today).map((days) => (days.from === days.to ? days.from : `${days.from} to ${days.to}`))

test('a weekday is the coming one and the last one, until something says which', () => {
  assert.deepEqual(from('Friday fine.'), ['2027-01-01', '2026-12-25'])
  assert.deepEqual(from('What did she say last Friday?'), ['2026-12-25'])
  assert.deepEqual(from('Next Monday at 3'), ['2026-12-28'])
  assert.deepEqual(from('Saturday'), ['2026-12-26', '2026-12-19'])
})

test('days close by, weeks and dates', () => {
  assert.deepEqual(from('today and tomorrow, not yesterday'), ['2026-12-26', '2026-12-27', '2026-12-25'])
  assert.deepEqual(from('What do I have this week?'), ['2026-12-21 to 2026-12-27'])
  assert.deepEqual(from('next week'), ['2026-12-28 to 2027-01-03'])
  assert.deepEqual(from('this weekend'), ['2026-12-26 to 2026-12-27'])
  assert.deepEqual(from('on January 12, or 14 Jan'), ['2027-01-12', '2027-01-14'])
  assert.deepEqual(from('December 3rd'), ['2026-12-03'])
})

test('nothing is made up', () => {
  assert.deepEqual(from('February 30'), [])
  assert.deepEqual(from('I may come in a week with 3 people.'), [])
})
