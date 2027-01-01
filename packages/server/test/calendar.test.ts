import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CalendarWindow } from '@kakite/core/apps/calendar'
import { eq } from 'drizzle-orm'
import { calendarFor, calendarReading } from '../src/calendar.ts'
import { connectedOf } from '../src/apps/connected.ts'
import { db } from '../src/db/index.ts'
import { connected } from '../src/db/schema.ts'
import { haveThem, pretend } from './pretend.ts'
import { person } from './setup.ts'

const dentist = { summary: 'Dentist', start: { dateTime: '2026-12-22T10:00:00+01:00' }, description: 'Private notes' }
const returned = { events: [{ event: dentist, source_calendar_id: 'private' }], bounded_outcome: { complete: true } }
const expected = { title: 'Dentist', start: dentist.start.dateTime }

test('only calendar labels and times leave the server, even for partial results', () => {
  const events = [
    ...returned.events,
    { event: { summary: 'Holiday', start: { date: '2026-12-25' }, end: { date: '2026-12-26' } } },
    { event: { ...dentist, status: 'cancelled' } },
    { event: { ...dentist, attendees: [{ self: true, responseStatus: 'declined' }] } },
  ]
  assert.deepEqual(calendarReading({ events, errors_by_calendar: { other: 'offline' } }), {
    events: [expected, { title: 'Holiday', start: '2026-12-25', end: '2026-12-26' }],
    partial: true,
  })
  assert.deepEqual(calendarReading({ events: [{ event: { summary: 'No date' } }] }), { events: [], partial: true })
})

test('calendar rejects stale accounts and permission changes including while reading', async () => {
  const { id } = await person(),
    other = await person()
  let change = false
  const { did } = pretend({
    GOOGLECALENDAR_EVENTS_LIST_ALL_CALENDARS: {
      is: 'reads',
      does: async () => {
        if (change)
          await db()
            .update(connected)
            .set({ may: { reads: 'never' } })
            .where(eq(connected.owner, id))
        return returned
      },
    },
  })
  await haveThem(id)
  const [one] = await connectedOf(id)
  const range = CalendarWindow.parse({
    id: one!.id,
    n: one!.n,
    from: '2026-12-01T00:00:00Z',
    until: '2027-01-01T00:00:00Z',
  })
  assert.ok(!CalendarWindow.safeParse({ ...range, until: '2028-01-01T00:00:00Z' }).success)
  assert.deepEqual(await calendarFor(other.id, range), { events: [] })
  assert.deepEqual(await calendarFor(id, { ...range, n: range.n + 1 }), { events: [] })
  assert.equal(did.length, 0)
  assert.deepEqual(await calendarFor(id, range), { events: [expected] })
  change = true
  assert.deepEqual(await calendarFor(id, range), { events: [] })
  assert.deepEqual(await calendarFor(id, range), { events: [] })
  await db()
    .update(connected)
    .set({ may: { reads: 'ask' } })
    .where(eq(connected.owner, id))
  assert.deepEqual(await calendarFor(id, range), { events: [] })
  assert.equal(did.length, 2)
})
