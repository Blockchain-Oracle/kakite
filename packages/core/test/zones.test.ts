import assert from 'node:assert/strict'
import test from 'node:test'
import { momentThere } from '../src/zones.ts'

const at = (words: string, zone: string) => momentThere(words, zone)?.toISOString()
test('nine o’clock is nine o’clock where they are, also when the clocks change', () => {
  assert.deepEqual(
    [
      at('2026-12-31T09:00', 'Africa/Lagos'),
      at('2027-06-01T09:00', 'America/New_York'),
      at('2027-03-14T09:00', 'America/New_York'),
      at('2027-03-13T23:30', 'America/New_York'),
      at('2027-01-01 00:15', 'Asia/Kolkata'),
      at('soon', 'Africa/Lagos'),
    ],
    [
      '2026-12-31T08:00:00.000Z',
      '2027-06-01T13:00:00.000Z',
      '2027-03-14T13:00:00.000Z',
      '2027-03-14T04:30:00.000Z',
      '2026-12-31T18:45:00.000Z',
      undefined,
    ],
  )
})
