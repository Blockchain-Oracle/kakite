import assert from 'node:assert/strict'
import test from 'node:test'
import { cameLast, nextAfter, whichDays, type Every } from '../../src/kept/every.ts'
import type { Job } from '../../src/kept/job.ts'
import { newsNow, saysMissed } from '../../src/kept/missed.ts'
import { off } from '../../src/kept/off.ts'
import { newThing } from '../../src/kept/thing.ts'

const at = (iso: string) => Date.parse(iso),
  next = (every: Every, now: string, zone = 'Africa/Lagos') => new Date(nextAfter(every, at(now), zone)).toISOString()

test('the next time: today when it’s still to come, or else the next day it’s on', () => {
  // Friday, 1 January 2027, and Lagos is an hour ahead.
  assert.equal(next({ at: '08:00' }, '2027-01-01T06:59:00Z'), '2027-01-01T07:00:00.000Z')
  assert.equal(next({ at: '08:00' }, '2027-01-01T07:00:00Z'), '2027-01-02T07:00:00.000Z')
  assert.equal(next({ at: '09:00', days: [1] }, '2027-01-01T12:00:00Z'), '2027-01-04T08:00:00.000Z')
  assert.equal(next({ at: '09:00', days: [1, 2, 3, 4, 5] }, '2027-01-01T12:00:00Z'), '2027-01-04T08:00:00.000Z')
  assert.equal(next({ at: '09:00', date: 31 }, '2027-02-01T12:00:00Z'), '2027-02-28T08:00:00.000Z')
})
test('eight stays eight when the clocks change', () => {
  assert.equal(next({ at: '08:00' }, '2027-03-13T14:00:00Z', 'America/New_York'), '2027-03-14T12:00:00.000Z')
  assert.equal(next({ at: '08:00' }, '2027-03-12T14:00:00Z', 'America/New_York'), '2027-03-13T13:00:00.000Z')
})
test('an alarm nobody stopped yesterday doesn’t keep today’s from ringing, and one put off for ten minutes stays that', () => {
  const its = { at: '2027-01-01T06:00:00.000Z', zone: 'Africa/Lagos', every: { at: '07:00' } },
    came = (now: string, one = its) => new Date(cameLast(one, at(now))).toISOString()
  assert.equal(came('2027-01-01T05:00:00Z'), '2027-01-01T06:00:00.000Z')
  assert.equal(came('2027-01-01T20:00:00Z'), '2027-01-01T06:00:00.000Z')
  assert.equal(came('2027-01-03T06:00:00Z'), '2027-01-03T06:00:00.000Z')
  assert.equal(came('2027-01-01T06:12:00Z', { ...its, at: '2027-01-01T06:10:00.000Z' }), '2027-01-01T06:10:00.000Z')
})
test('it’s said the way people say it', () => {
  assert.deepEqual(
    [
      { at: '08:00' },
      { at: '19:30' },
      { at: '23:00' },
      { at: '07:00', days: [1, 2, 3, 4, 5] },
      { at: '10:00', days: [6, 0] },
      { at: '09:00', days: [4, 1] },
      { at: '09:00', days: [0, 3, 1] },
      { at: '09:00', date: 1 },
      { at: '09:00', date: 22 },
    ].map(whichDays),
    [
      'Every morning',
      'Every evening',
      'Every night',
      'Every weekday',
      'Every weekend',
      'Every Monday and Thursday',
      'Every Monday, Wednesday and Sunday',
      'On the 1st of every month',
      'On the 22nd of every month',
    ],
  )
})
test('“stop” ends this one time while it rings, and all of them while it’s quiet', () => {
  const alarm = {
      ...newThing('alarm', '', { at: '2027-01-01T06:00:00.000Z', zone: 'Africa/Lagos', every: { at: '07:00' } }),
    },
    rings = off(alarm, at('2027-01-01T06:03:00Z')),
    quiet = off(alarm, at('2027-01-01T05:00:00Z'))
  assert.deepEqual([rings.change.gone, rings.change.body.at], [false, '2027-01-02T06:00:00.000Z'])
  assert.match(rings.says, /^That’s it for now\. It comes again /)
  assert.deepEqual([quiet.change.gone, quiet.says], [true, 'The alarm is off.'])
})
const ago = (days: number, hour: number) => new Date(2027, 0, 1 - days, hour).getTime()
test('what was missed is told in one line: one with its time, or how many', () => {
  const now = new Date(2027, 0, 1, 14)
  assert.deepEqual(
    [
      saysMissed(1, ago(0, 8), now),
      saysMissed(1, ago(0, 13), now),
      saysMissed(1, ago(1, 8), now),
      saysMissed(3, ago(0, 8), now),
    ],
    [
      'You missed one this morning.',
      'You missed one this afternoon.',
      'You missed one yesterday.',
      'You missed three.',
    ],
  )
})
test('what came a moment ago stands there itself, later it was missed, and a reminder of that while goes along', () => {
  const job = { id: 'job', stands: 'done', madeAt: '2027-01-01T07:00:00.000Z', gone: false } as Job,
    body = { at: '2027-01-02T07:00:00.000Z', zone: 'Africa/Lagos', every: { at: '08:00' }, ran: 'job' },
    routine = { id: 'one', kind: 'routine', words: 'Show me what’s on', body },
    call = {
      id: 'two',
      kind: 'reminder',
      words: 'Call Maya',
      body: { at: '2027-01-01T09:30:00.000Z', zone: 'Africa/Lagos' },
    },
    news = (now: string, things: (typeof routine | typeof call)[] = [routine, call], isAside = false) =>
      newsNow<typeof routine | typeof call>(things, () => job, { now: at(now), isAside: () => isAside })
  assert.equal(news('2027-01-01T07:05:00Z')?.is, 'came')
  const late = news('2027-01-01T11:00:00Z')
  assert.deepEqual(late?.is === 'missed' && [late.all.map(({ name }) => name), late.reminders.length], [
    ['What’s on'],
    1,
  ])
  const seen = news('2027-01-01T11:00:00Z', [routine, call], true)
  assert.equal(seen?.is === 'missed' && seen.reminders.length, 0)
  // They've looked at it, on any device.
  assert.equal(news('2027-01-01T11:00:00Z', [{ ...routine, body: { ...body, seen: 'job' } as never }]), undefined)
  assert.equal(
    news('2027-01-01T11:00:00Z', [{ ...routine, body: { ...body, paused: true, failed: 2 } as never }])?.is,
    'failed',
  )
})
