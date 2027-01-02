// A day that goes into a calendar without an hour, and what stands under it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asksToPut, noTimeYet, Puts, putsOf } from '../../src/kept/puts.ts'

const now = new Date('2027-01-01T12:00:00')
const says = (day: string, part?: 'evening' | 'night') =>
  noTimeYet({ title: 'Dinner', day, ...(part && { part }) }, now)

test('what goes in, out of a day or an hour', () => {
  assert.deepEqual(putsOf('Dinner', { day: '2027-01-03', part: 'evening' }), {
    title: 'Dinner',
    day: '2027-01-03',
    part: 'evening',
  })
  const timed = putsOf('Dinner', { day: '2027-01-03', at: '2027-01-03T19:00:00.000Z' })
  assert.deepEqual(timed, { title: 'Dinner', start: '2027-01-03T19:00:00.000Z', end: '2027-01-03T22:00:00.000Z' })
  assert.equal(Puts.safeParse(timed).success, true)
  assert.equal(Puts.safeParse({ title: 'Dinner' }).success, false)
  assert.equal(asksToPut({ title: 'Dinner', day: '2027-01-03' }), 'Put “Dinner” in my calendar, on Sunday 3 January.')
})
test('it says that there’s no time yet', () => {
  assert.equal(says('2027-01-03', 'evening'), 'Sunday evening. No time yet')
  assert.equal(says('2027-01-03'), 'Sunday. No time yet')
  assert.equal(says('2027-01-02', 'evening'), 'Tomorrow evening. No time yet')
  assert.equal(says('2027-01-01', 'night'), 'Tonight. No time yet')
  assert.equal(says('2027-01-01', 'evening'), 'This evening. No time yet')
  assert.match(says('2027-01-24', 'evening'), /24.*, in the evening\. No time yet/)
})
