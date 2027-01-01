import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ToDays } from '@kakite/core/day/event'
import { Fault } from '@kakite/core/faults'
import { eq } from 'drizzle-orm'
import { connectedOf } from '../src/apps/connected.ts'
import { eventsFrom } from '../src/day/google.ts'
import { eventsFrom as fromOutlook } from '../src/day/outlook.ts'
import { daysFor } from '../src/day/read.ts'
import { db } from '../src/db/index.ts'
import { connected } from '../src/db/schema.ts'
import { haveThem, pretend } from './pretend.ts'
import { person } from './setup.ts'

const ME = 'kemi@example.com',
  HOLIDAYS = 'en.ng#holiday@group.v.calendar.google.com',
  CLUB = 'c_club@group.calendar.google.com',
  HIDDEN = 'c_old@group.calendar.google.com',
  COLLEAGUE = 'sam@example.com',
  CALENDARS = [
    { id: ME, summary: ME, primary: true, selected: true },
    { id: HOLIDAYS, summary: 'Holidays in Nigeria', selected: true },
    { id: CLUB, summary: 'Running club', selected: true },
    { id: HIDDEN, summary: 'Old' },
    { id: COLLEAGUE, summary: 'Sam', selected: true },
  ],
  at = (time: string) => ({ dateTime: `2026-12-31T${time}:00+01:00` }),
  row = (id: string, more: object = {}, inside = ME) => ({
    event: { id, summary: id, start: at('10:00'), end: at('11:00'), description: 'Private notes', ...more },
    source_calendar_id: inside,
  }),
  me = (responseStatus: string) => ({ email: ME, self: true, responseStatus }),
  maya = { email: 'Maya@Example.com', displayName: 'Maya Cole', responseStatus: 'accepted' },
  read = (...events: object[]) => eventsFrom({ events, bounded_outcome: { complete: true } }, CALENDARS)

test('what counts in Google Calendar, and nothing that was written inside', () => {
  const { events, partial } = read(
    row('Lunch', {
      attendees: [me('accepted'), maya],
      organizer: { email: ME, self: true },
      location: ' By the river ',
    }),
    row('Invited', { attendees: [me('needsAction'), maya], organizer: maya }),
    row('Perhaps', { attendees: [me('tentative'), maya], organizer: maya }),
    row('No', { attendees: [me('declined'), maya], organizer: maya }),
    row('Off', { status: 'cancelled' }),
    row('Home', { eventType: 'workingLocation', start: { date: '2026-12-31' }, end: { date: '2027-01-01' } }),
    row('A note', { transparency: 'transparent', recurringEventId: 'notes' }),
    row('New Year’s Eve', { start: { date: '2026-12-31' }, end: { date: '2027-01-01' } }, HOLIDAYS),
    row('Run', {}, CLUB),
    row('Old', {}, HIDDEN),
    row('Sam’s dentist', {}, COLLEAGUE),
  )
  assert.equal(partial, undefined)
  assert.deepEqual(
    events.map(({ id }) => id),
    ['Lunch', 'Invited', 'Perhaps', 'A note', 'New Year’s Eve', 'Run'],
  )
  const [lunch, invited, perhaps, note, eve, run] = events
  assert.deepEqual(lunch, {
    id: 'Lunch',
    title: 'Lunch',
    inside: ME,
    start: '2026-12-31T10:00:00+01:00',
    end: '2026-12-31T11:00:00+01:00',
    where: 'By the river',
    who: [{ name: 'Maya Cole', address: 'maya@example.com' }],
    isTheirs: true,
  })
  assert.deepEqual([invited?.says, invited?.from?.name, invited?.isTheirs], ['waits', 'Maya Cole', undefined])
  assert.equal(perhaps?.says, 'maybe')
  assert.deepEqual([note?.isFree, note?.series], [true, 'notes'])
  assert.deepEqual([eve?.isPublic, eve?.start, eve?.calendar], [true, '2026-12-31', undefined])
  assert.equal(run?.calendar, 'Running club')
  assert.ok(!JSON.stringify(events).includes('Private notes'))
})

const isPartial = (said: unknown, calendars: typeof CALENDARS | undefined = CALENDARS) =>
  eventsFrom(said, calendars).partial
test('whatever could be missing is said', () => {
  assert.equal(isPartial({ events: [{ event: { id: 'x', summary: 'No date' } }] }), true)
  assert.equal(isPartial({ events: [], bounded_outcome: { complete: false } }), true)
  assert.equal(isPartial({ events: [], errors_by_calendar: { [CLUB]: 'offline' } }), true)
  // A calendar that doesn't count can't make it unsure.
  assert.equal(isPartial({ events: [], errors_by_calendar: { [COLLEAGUE]: 'offline' } }), undefined)
  assert.equal(isPartial('nothing to read'), true)
  assert.equal(eventsFrom({ events: [] }).partial, true)
  // One without a name is something all the same.
  assert.deepEqual(
    read(row('x', { summary: undefined })).events.map(({ title }) => title),
    [undefined],
  )
})

const utc = (time: string) => ({ dateTime: `2026-12-31T${time}:00.0000000`, timeZone: 'UTC' })
test('Outlook, as Microsoft writes it down', () => {
  const one = (id: string, more: object = {}) => ({
      id,
      subject: id,
      start: utc('09:00'),
      end: utc('10:00'),
      isOrganizer: true,
      ...more,
    }),
    sam = { emailAddress: { name: 'Sam', address: 'Sam@Example.com' } },
    { events, partial } = fromOutlook(
      {
        value: [
          one('Lunch', { attendees: [{ emailAddress: { address: ME } }, sam], location: { displayName: 'Roof' } }),
          one('Invited', { isOrganizer: false, organizer: sam, responseStatus: { response: 'notResponded' } }),
          one('No', { isOrganizer: false, responseStatus: { response: 'declined' } }),
          one('Trip', {
            isAllDay: true,
            start: utc('00:00'),
            end: { dateTime: '2027-01-02T00:00:00.0000000' },
            showAs: 'free',
          }),
        ],
      },
      ME,
    )
  assert.equal(partial, undefined)
  assert.deepEqual(events, [
    {
      id: 'Lunch',
      title: 'Lunch',
      start: '2026-12-31T09:00:00Z',
      end: '2026-12-31T10:00:00Z',
      where: 'Roof',
      who: [{ name: 'Sam', address: 'sam@example.com' }],
      isTheirs: true,
    },
    {
      id: 'Invited',
      title: 'Invited',
      start: '2026-12-31T09:00:00Z',
      end: '2026-12-31T10:00:00Z',
      from: { name: 'Sam', address: 'sam@example.com' },
      says: 'waits',
    },
    { id: 'Trip', title: 'Trip', start: '2026-12-31', end: '2027-01-02', isFree: true, isTheirs: true },
  ])
})

const refused = (error: unknown) => error instanceof Fault && error.code === 'not-yours'
test('only their own calendar, only while it may be read, also when that changes meanwhile', async () => {
  const { id } = await person(),
    other = await person()
  let change = false
  const { did } = pretend({
    GOOGLECALENDAR_EVENTS_LIST_ALL_CALENDARS: {
      is: 'reads',
      does: async () => {
        if (change) await may('never')
        return { events: [row('Dentist')], bounded_outcome: { complete: true } }
      },
    },
    GOOGLECALENDAR_LIST_CALENDARS: { is: 'reads', does: () => ({ calendars: CALENDARS }) },
  })
  const may = (reads: 'never' | 'ask') => db().update(connected).set({ may: { reads } }).where(eq(connected.owner, id))
  await haveThem(id)
  const [one] = await connectedOf(id),
    span = ToDays.parse({ at: one!.id, from: '2026-12-01T00:00:00Z', until: '2027-01-01T00:00:00Z' })
  assert.ok(!ToDays.safeParse({ ...span, until: '2028-01-01T00:00:00Z' }).success)
  await assert.rejects(daysFor(other.id, span), refused)
  assert.equal(did.length, 0)
  const { events, partial } = await daysFor(id, span)
  assert.deepEqual([events.length, events[0]?.at, events[0]?.app, partial], [1, one!.id, 'googlecalendar', undefined])
  assert.equal(did.length, 2)
  change = true
  await assert.rejects(daysFor(id, span), refused)
  await may('ask')
  await assert.rejects(daysFor(id, span), refused)
  assert.equal(did.length, 4)
})
