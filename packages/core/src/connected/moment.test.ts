import assert from 'node:assert/strict'
import { test } from 'node:test'
import { movedTo, onTheirWall } from './moment.ts'

test('a moment is shown as it stands on their own wall', () => {
  assert.deepEqual(onTheirWall('2026-12-28T15:00:00Z', 'Africa/Lagos'), { day: '2026-12-28', time: '16:00' })
  assert.deepEqual(onTheirWall('2026-12-28T23:30:00Z', 'Africa/Lagos'), { day: '2026-12-29', time: '00:30' })
  assert.deepEqual(onTheirWall('2026-12-28T15:00', 'Africa/Lagos'), { day: '2026-12-28', time: '15:00' })
  assert.deepEqual(onTheirWall('2026-12-28', 'America/New_York'), { day: '2026-12-28' })
})

test('what they change goes back in the way the app wrote it', () => {
  const to = { day: '2026-12-29', time: '17:30' }
  const written = ['2026-12-28T16:00:00+01:00', '2026-12-28T15:00:00.000Z', '2026-12-28T16:00:00', '2026-12-28 16:00', '2026-12-28T16:00+0100', '2026-12-28'].map((one) => movedTo(one, to, 'Africa/Lagos'))
  assert.deepEqual(written, ['2026-12-29T17:30:00+01:00', '2026-12-29T16:30:00.000Z', '2026-12-29T17:30:00', '2026-12-29 17:30', '2026-12-29T17:30+0100', '2026-12-29'])
})

test('it is right on both sides of the day the clocks change', () => {
  const winter = '2027-03-13T09:00:00-05:00'
  assert.equal(movedTo(winter, { day: '2027-03-15', time: '09:00' }, 'America/New_York'), '2027-03-15T09:00:00-04:00')
  assert.equal(movedTo('2027-03-13T14:00:00Z', { day: '2027-03-15', time: '09:00' }, 'America/New_York'), '2027-03-15T13:00:00Z')
})
