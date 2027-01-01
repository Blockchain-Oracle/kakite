// "Move lunch to two.": which one in their calendar that is, and which two o'clock.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Event } from '../../src/day/event.ts'
import { besideMoved, movedSays, shortName, type Moved } from '../../src/day/moved.ts'
import { goesTo, movesIn, toRead, whichOne } from '../../src/day/moves.ts'

/** Wednesday, a quarter to seven in the evening, in Lagos. */
const here = { now: Date.parse('2026-12-30T17:48:00Z'), zone: 'Africa/Lagos' }
const is = (title: string, start: string, hours: number, more: Partial<Event> = {}): Event => ({
  id: title,
  at: 'one',
  app: 'googlecalendar',
  title,
  start: `${start}:00+01:00`,
  end: new Date(Date.parse(`${start}:00+01:00`) + hours * 3_600_000).toISOString(),
  isTheirs: true,
  ...more,
})
const MAYA = { name: 'Maya Okafor', address: 'maya@example.com' },
  WEEK = [
    is('The new pictures', '2026-12-31T10:00', 1, { who: [{ name: 'Priya Shah' }] }),
    is('Lunch with Maya', '2026-12-31T13:00', 1.5, { who: [MAYA] }),
    is('Yoga', '2026-12-31T18:00', 2),
    is('Dentist’s appointment', '2027-01-04T09:30', 0.5),
    is('Team lunch', '2027-01-05T12:30', 1),
  ]
const found = (said: string, events: readonly Event[] = WEEK) => {
  const move = movesIn(said),
    event = move && whichOne(move, events, here)
  if (!move || !event?.isTheirs) return undefined
  const its = goesTo(move, event, here)
  return its && { event, ...its }
}
const goes = (said: string, events: readonly Event[] = WEEK) => {
  const its = found(said, events)
  return its && [its.event.title, its.start.toISOString().slice(0, 16), (+its.end - +its.start) / 3_600_000]
}

test('an hour is the one that’s near to where it stands, and it lasts as long as before', () => {
  assert.deepEqual(goes('Move lunch to two.'), ['Lunch with Maya', '2026-12-31T13:00', 1.5])
  assert.deepEqual(goes('Move yoga to seven.'), ['Yoga', '2026-12-31T18:00', 2])
  assert.deepEqual(goes('Can you move my lunch with Maya to half past twelve?'), [
    'Lunch with Maya',
    '2026-12-31T11:30',
    1.5,
  ])
  assert.deepEqual(goes('Please change yoga from six to eight.'), ['Yoga', '2026-12-31T19:00', 2])
  assert.deepEqual(goes('Reschedule the dentist to ten'), ['Dentist’s appointment', '2027-01-04T09:00', 0.5])
})
test('a day alone keeps the hour, and a day with an hour changes both', () => {
  assert.deepEqual(goes('Move yoga to Friday'), ['Yoga', '2027-01-01T17:00', 2])
  assert.deepEqual(goes('Move yoga to Friday at seven'), ['Yoga', '2027-01-01T18:00', 2])
  assert.deepEqual(goes('Move yoga to seven on Friday'), ['Yoga', '2027-01-01T18:00', 2])
})
test('later and earlier, by so much', () => {
  assert.deepEqual(goes('Push yoga back an hour.'), ['Yoga', '2026-12-31T18:00', 2])
  assert.deepEqual(goes('Move lunch half an hour earlier'), ['Lunch with Maya', '2026-12-31T11:30', 1.5])
  assert.deepEqual(goes('Bring yoga forward by two hours'), ['Yoga', '2026-12-31T15:00', 2])
  assert.deepEqual(goes('Move yoga a day later'), ['Yoga', '2027-01-01T17:00', 2])
  assert.deepEqual(goes('Postpone yoga by a week'), ['Yoga', '2027-01-07T17:00', 2])
  assert.deepEqual(goes('Move yoga a week later'), ['Yoga', '2027-01-07T17:00', 2])
  // Some people mean sooner by that, and some later.
  assert.equal(movesIn('Move yoga back an hour'), undefined)
  assert.equal(movesIn('Move yoga forward an hour'), undefined)
})
test('which one: by its day, by its hour, by who’s in it, or the next one', () => {
  assert.deepEqual(goes('Move tomorrow’s lunch to two'), ['Lunch with Maya', '2026-12-31T13:00', 1.5])
  assert.deepEqual(goes('Move my ten o’clock to eleven'), ['The new pictures', '2026-12-31T10:00', 1])
  assert.deepEqual(goes('Move my meeting with Priya to eleven'), ['The new pictures', '2026-12-31T10:00', 1])
  assert.deepEqual(goes('Move my next meeting to eleven'), ['The new pictures', '2026-12-31T10:00', 1])
  assert.deepEqual(goes('Move yoga at six to seven'), ['Yoga', '2026-12-31T18:00', 2])
})
test('what isn’t certain is for somebody who thinks', () => {
  const two = [...WEEK, is('Lunch with Sam', '2026-12-31T12:00', 1)]
  assert.equal(goes('Move lunch to two', two), undefined)
  assert.deepEqual(goes('Move lunch with Sam to two', two), ['Lunch with Sam', '2026-12-31T13:00', 1])
  // The very same one in two of their calendars is one.
  assert.deepEqual(
    goes('Move yoga to seven', [...WEEK, { ...WEEK[2]!, at: 'two', isTheirs: undefined } as unknown as Event]),
    ['Yoga', '2026-12-31T18:00', 2],
  )
  // Somebody else asked them to come, so it isn't theirs to move.
  assert.equal(goes('Move yoga to seven', [{ ...WEEK[2]!, isTheirs: undefined }] as unknown as Event[]), undefined)
  assert.equal(goes('Move lunch to one'), undefined)
  // One in the afternoon is as far from seven in the morning as from seven in the evening.
  assert.equal(goes('Move lunch to seven'), undefined)
  // Already over.
  assert.equal(goes('Move breakfast to nine', [is('Breakfast', '2026-12-30T08:00', 1)]), undefined)
  assert.equal(goes('Move the party to nine'), undefined)
  // There's one on that day too.
  assert.equal(goes('Move lunch to Tuesday at two'), undefined)
})
test('a sentence about something else asks no calendar at all', () => {
  for (const said of [
    'Move my meeting to two',
    'Move it to two',
    'Move my alarm to seven',
    'Move the window to the left',
    'Move yoga to seven every week',
    'Move this file to Friday',
    'Put dinner in my calendar on Saturday at seven',
    'Move lunch',
    'Tell Maya to move lunch to two',
    'Move everything to Friday',
  ])
    assert.equal(movesIn(said), undefined, said)
})
const day = (said: string) => {
  const span = toRead(movesIn(said)!, here)!
  return [new Date(span.from).toISOString().slice(0, 16), (span.until - span.from) / 86_400_000]
}
test('it reads the day they say, and otherwise the next days', () => {
  assert.deepEqual(day('Move tomorrow’s lunch to two'), ['2026-12-30T23:00', 1])
  assert.deepEqual(day('Move yoga on 20 January to seven'), ['2027-01-19T23:00', 1])
  assert.deepEqual(day('Move lunch to two'), ['2026-12-30T17:48', 8])
  assert.deepEqual(day('Move my ten o’clock to eleven'), ['2026-12-30T17:48', 8])
})

const moved = (said: string): Moved => {
  const { event, start, end } = found(said)!
  return {
    name: event.title!,
    from: { at: event.start, until: event.end },
    to: { at: start.toISOString(), until: end.toISOString() },
    ...(event.who && { who: event.who.map(({ name }) => name) }),
  }
}
const says = (said: string) => movedSays(moved(said), here)
test('whoever is in it hears what’s new, and nothing else', () => {
  assert.equal(says('Move lunch to two'), 'Lunch at two, not at one.')
  assert.equal(says('Move lunch to Friday'), 'Lunch on Friday, not tomorrow.')
  assert.equal(says('Move lunch to Friday at two'), 'Lunch on Friday at two, not tomorrow at one.')
  assert.equal(shortName({ name: 'Lunch with Maya', who: ['Maya Okafor'] }), 'Lunch')
  assert.equal(shortName({ name: 'Lunch with Maya', who: ['Maya Okafor', 'Sam'] }), 'Lunch with Maya')
})
test('in the strip it goes from where it stood to where it is, and back again', () => {
  const its = moved('Move yoga to seven'),
    bar = (events: Event[], isBack = false) =>
      besideMoved(its, events, here, isBack).strip.bars.filter(({ name }) => name === 'Yoga')
  // Their calendar may have it in the old place still, or in the new one already. It stands there once.
  for (const events of [
    WEEK,
    WEEK.map((one) => (one.title === 'Yoga' ? { ...one, start: its.to.at, end: its.to.until! } : one)),
    [],
  ]) {
    const [there, ...more] = bar(events)
    assert.equal(more.length, 0)
    assert.ok(there!.was!.left < there!.left)
    const [back] = bar(events, true)
    assert.deepEqual([back!.left, back!.was!.left], [there!.was!.left, there!.left])
  }
  assert.match(besideMoved(its, WEEK, here).about, /^Yoga, 7:00|^Yoga, 19:00/)
  // On another day there's nowhere it comes from.
  assert.equal(besideMoved(moved('Move yoga to Friday'), WEEK, here).strip.bars[0]!.was, undefined)
})
