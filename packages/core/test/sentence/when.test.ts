import assert from 'node:assert/strict'
import { test } from 'node:test'
import { when, type When } from '../../src/sentence/when/read.ts'
import { momentThere } from '../../src/zones.ts'
import { SAID, type Row } from './when-said.ts'

/** What came out, in the words of the list. */
const inWords = (out: When, { zone }: Required<Row>) => {
  if (out.is === 'long') return `${out.ms / 1_000}s`
  if (out.is === 'at') return out.at.toLocaleString('sv', { timeZone: zone }).replace(' ', 'T').slice(0, 16)
  return out.is === 'day' ? [out.day, out.part].filter(Boolean).join(' ') : out.is
}
const secondsOf = (length: string) =>
  [...length.matchAll(/(\d+)([hms])/g)].reduce(
    (sum, [, count, unit]) => sum + Number(count) * (unit === 'h' ? 3_600 : unit === 'm' ? 60 : 1),
    0,
  )
const ask = (said: string, now: string, zone: string, kind: 'timer' | 'alarm' | 'reminder' = 'alarm') =>
  when(said, { for: kind, now: momentThere(now, zone)!, zone })
const iso = (out: When) => (out.is === 'at' || out.is === 'long' ? out.at.toISOString().slice(0, 16) : out.is)

test('every sentence on the list means what a person would mean', () => {
  for (const row of SAID as Required<Row>[]) {
    const out = when(row.said, {
      for: row.for === 'none' ? undefined : row.for,
      now: momentThere(row.now, row.zone)!,
      zone: row.zone,
    })
    const means = /^(?:\d+[hms])+$/.test(row.means) ? `${secondsOf(row.means)}s` : row.means
    assert.equal(inWords(out, row), means, row.said)
  }
})

test('two readings: both are offered, the nearer one first', () => {
  const out = ask('Remind me at 7.', '2026-10-14T20:00', 'Europe/London', 'reminder')
  assert.deepEqual(out, {
    is: 'unsure',
    why: 'which-time',
    could: [{ at: new Date('2026-10-15T06:00Z') }, { at: new Date('2026-10-15T18:00Z') }],
  })
})

test('something about time that wasn’t read makes it unsure, however sure the rest looks', () => {
  for (const said of [
    'Tomorrow at 5 or 6',
    'Friday the 16th 0600 7:15',
    'Alarm at 6 am 45',
    'Tomorrow at 9 am, 3 weeks',
  ])
    assert.equal(ask(said, '2026-10-14T10:00', 'Europe/London').is, 'unsure', said)
})

test('the night the clocks go back: seven is seven, and three hours are three hours', () => {
  const zone = 'Europe/London',
    now = '2026-10-24T23:30' // 22:30 in Greenwich
  assert.equal(iso(ask('Wake me at 7', now, zone)), '2026-10-25T07:00')
  assert.equal(iso(ask('In 3 hours', now, zone)), '2026-10-25T01:30')
  // Half past one comes twice. The first one, because too early can be snoozed.
  assert.equal(iso(ask('Alarm at 1:30 am', now, zone)), '2026-10-25T00:30')
})

test('the night they go forward: an hour that isn’t there is asked about', () => {
  const [zone, now] = ['America/New_York', '2027-03-13T22:00']
  assert.deepEqual(ask('Alarm at 2:30 am', now, zone), { is: 'unsure', why: 'no-such-time', could: [] })
  assert.equal(iso(ask('Wake me at 7', now, zone)), '2027-03-14T11:00')
  assert.equal(iso(ask('In 5 hours', now, zone)), '2027-03-14T08:00')
})

test('around midnight "tomorrow" is asked about, and a new year is the right one', () => {
  assert.equal(ask('Tomorrow at 7', '2026-10-15T00:30', 'Africa/Lagos').is, 'unsure')
  assert.equal(iso(ask('Tomorrow at 7', '2026-12-31T23:59', 'Africa/Lagos')), '2027-01-01T06:00')
  assert.equal(iso(ask('In 2 minutes', '2026-12-31T23:59', 'Africa/Lagos')), '2026-12-31T23:01')
})
