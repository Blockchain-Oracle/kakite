// The day on the small leaf beside something in a calendar.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { whenIn } from '../src/agent/when-it-is.ts'

const LAGOS = 'Africa/Lagos'
test('the day it’s on is read from what went to the app', () => {
  const all: [Record<string, unknown>, string | undefined][] = [
    [{ summary: 'Dinner', start_datetime: '2027-01-02T19:00:00', event_duration_hour: 2 }, '2027-01-02T18:00:00.000Z'],
    [
      { start_datetime: '2027-01-02T19:00', timezone: 'Europe/Berlin', end_datetime: '2027-01-02T21:00' },
      '2027-01-02T18:00:00.000Z',
    ],
    [
      { start: { dateTime: '2027-01-02T19:00:00+09:00' }, end: { dateTime: '2027-01-02T20:00:00+09:00' } },
      '2027-01-02T10:00:00.000Z',
    ],
    [{ content: 'Milk', due_date: '2027-01-04' }, '2027-01-04'],
    // Outlook says a whole day with hours, and it's still no time.
    [{ start_datetime: '2027-01-03T00:00:00', end_datetime: '2027-01-04T00:00:00', is_all_day: true }, '2027-01-03'],
    // Two different ones, and nobody knows which.
    [{ start_date: '2027-01-04', due_date: '2027-01-05' }, undefined],
    [{ content: 'Party on 2027-01-04', due_string: 'tomorrow' }, undefined],
    [{ start_datetime: '2027-13-45T99:00' }, undefined],
    [{}, undefined],
  ]
  for (const [args, when] of all) assert.equal(whenIn(args, LAGOS), when, JSON.stringify(args))
})
