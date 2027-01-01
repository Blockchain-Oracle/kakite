// "Move yoga to seven.": a rule finds it in their calendar and moves it, and nobody thinks. With somebody else in it, it waits on a card.
import { call, pretend, says, haveThem } from './pretend.ts'
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { asks, cardsIn, over, until } from './job-ready.ts'
import { person } from './setup.ts'

const TOMORROW = new Date(Date.now() + 86_400_000 + 3_600_000).toISOString().slice(0, 10),
  at = (hour: string) => ({ dateTime: `${TOMORROW}T${hour}:00+01:00`, timeZone: 'Africa/Lagos' }),
  ME = { email: 'kemi@example.com', self: true }
type Lies = { id: string; summary: string; start: object; end: object; attendees?: object[]; organizer?: object }
const its = (id: string, summary: string, from: string, to: string, more: object = {}): Lies =>
  ({
    id,
    summary,
    start: at(from),
    end: at(to),
    creator: ME,
    organizer: ME,
    ...more,
  }) as Lies
const calendar = { lies: [] as Lies[], fails: false }
const { thinks, heard, did } = pretend({
  GOOGLECALENDAR_EVENTS_LIST_ALL_CALENDARS: {
    is: 'reads',
    does: () => ({
      events: calendar.lies.map((event) => ({ event, source_calendar_id: ME.email })),
      bounded_outcome: { complete: true },
    }),
  },
  GOOGLECALENDAR_LIST_CALENDARS: {
    is: 'reads',
    does: () => ({ calendars: [{ id: ME.email, summary: ME.email, primary: true, selected: true }] }),
  },
  GOOGLECALENDAR_EVENTS_GET: {
    is: 'reads',
    does: ({ event_id: id }) => ({ response_data: calendar.lies.find((one) => one.id === id) }),
  },
  GOOGLECALENDAR_PATCH_EVENT: {
    is: 'mine',
    changes: ['event_id'],
    people: ['attendees', 'send_updates'],
    place: ['calendar_id'],
    takes: {
      event_id: {},
      calendar_id: {},
      start_time: {},
      end_time: {},
      timezone: {},
      attendees: {},
      send_updates: {},
    },
    does({ event_id: id, start_time: start, end_time: end }) {
      if (calendar.fails) return { error: 'That calendar is read only', status_code: 403 }
      const one = calendar.lies.find((event) => event.id === id)!
      one.start = { dateTime: `${String(start)}+01:00`, timeZone: 'Africa/Lagos' }
      one.end = { dateTime: `${String(end)}+01:00`, timeZone: 'Africa/Lagos' }
      return { response_data: { ...one } }
    },
  },
})
beforeEach(() => {
  heard.length = did.length = thinks.length = 0
  calendar.fails = false
  calendar.lies = [
    its('lunch-with-maya-in-the-old-town', 'Lunch with Maya', '13:00', '14:30', {
      attendees: [ME, { email: 'maya@example.com', displayName: 'Maya Okafor' }],
    }),
    its('yoga-in-the-evening-every-week-20270102T170000Z', 'Yoga', '18:00', '20:00'),
  ]
})
async function ask(words: string) {
  const who = await person()
  await haveThem(who.id, { who: ME.email })
  return asks(words, {}, Promise.resolve(who))
}
const moves = () => did.filter(({ name }) => name === 'GOOGLECALENDAR_PATCH_EVENT').map(({ args }) => args)

test('nobody else is in it: it’s moved at once, without an AI, and Undo puts it back', async () => {
  const { id, mine } = await ask('Move yoga to seven.'),
    job = await over(id),
    step = job.steps.find(({ looks }) => !looks)!
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 0)
  assert.deepEqual(moves(), [
    {
      calendar_id: 'primary',
      event_id: 'yoga-in-the-evening-every-week-20270102T170000Z',
      start_time: `${TOMORROW}T19:00:00`,
      end_time: `${TOMORROW}T21:00:00`,
      timezone: 'Africa/Lagos',
      send_updates: 'none',
    },
  ])
  assert.deepEqual([step.says, step.stands, step.canUndo], ['Yoga', 'done', true])
  assert.deepEqual(step.moved, {
    name: 'Yoga',
    from: { at: `${TOMORROW}T17:00:00.000Z`, until: `${TOMORROW}T19:00:00.000Z` },
    to: { at: `${TOMORROW}T18:00:00.000Z`, until: `${TOMORROW}T20:00:00.000Z` },
  })
  assert.equal((await cardsIn(id)).length, 0)

  await mine.do({ do: 'undo', id, step: step.id })
  const after = await until(id, ({ steps }) => steps.some(({ stands }) => stands === 'undone'))
  assert.equal(heard.length, 0)
  assert.equal(moves()[1]!.start_time, `${TOMORROW}T18:00:00`)
  assert.equal(moves()[1]!.end_time, `${TOMORROW}T20:00:00`)
  assert.equal(after.stands, 'done')
  assert.deepEqual(after.steps.filter(({ looks }) => !looks).length, 1)
})

test('Maya is in it: she only gets the new time after a yes, and the card says what she gets', async () => {
  const { id } = await ask('Move lunch to two.'),
    job = await over(id),
    [card] = await cardsIn(id)
  assert.equal(heard.length, 0)
  assert.equal(moves().length, 0)
  assert.equal(job.stands, 'done')
  assert.deepEqual(card!.to, [{ name: 'Maya Okafor', address: 'maya@example.com' }])
  assert.deepEqual(
    [card!.does, card!.words, card!.stands, card!.more],
    ['Send', 'Lunch at two, not at one.', 'waiting', []],
  )
  const { moved, args } = card!.place as { moved: { name: string; who: string[] }; args: Record<string, unknown> }
  assert.deepEqual([moved.name, moved.who], ['Lunch with Maya', ['Maya Okafor']])
  assert.equal(args.send_updates, 'all')
  assert.equal(args.start_time, `${TOMORROW}T14:00:00`)
  assert.equal(args.event_id, 'lunch-with-maya-in-the-old-town')
})

test('somebody else asked them to come, or there are two of that name: then somebody thinks', async () => {
  thinks.push(() => [says('Only Priya can move that.')])
  calendar.lies.push(
    its('the-new-pictures', 'The new pictures', '10:00', '11:00', {
      organizer: { email: 'priya@example.com', displayName: 'Priya' },
      attendees: [ME, { email: 'priya@example.com' }],
    }),
  )
  const first = await over((await ask('Move the new pictures to eleven.')).id)
  assert.equal(heard.length, 1)
  assert.equal(first.shows.says, 'Only Priya can move that.')
  assert.deepEqual(first.steps, [])

  thinks.push(() => [says('Which yoga?')])
  calendar.lies.push(its('another-yoga', 'Yoga', '08:00', '09:00'))
  await over((await ask('Move yoga to seven.')).id)
  assert.equal(heard.length, 2)
  assert.equal(moves().length, 0)
})

test('the calendar says no: nothing is claimed, and somebody looks at it', async () => {
  calendar.fails = true
  thinks.push(() => [says('Your calendar didn’t let me.')])
  const job = await over((await ask('Move yoga to seven.')).id)
  assert.equal(job.steps.find(({ looks }) => !looks)?.stands, 'no')
  assert.equal(heard.length, 1)
})

const asksToMove = (more: object) => () => [
  call(
    'GOOGLECALENDAR_PATCH_EVENT',
    {
      kakite_says: 'Move lunch with Maya',
      event_id: 'lunch-with-maya-in-the-old-town',
      start_time: `${TOMORROW}T14:00:00`,
      timezone: 'Africa/Lagos',
      send_updates: 'all',
      ...more,
    },
    `move${Math.random()}`,
  ),
]
const asksToLook = () => [
  call('GOOGLECALENDAR_EVENTS_GET', { event_id: 'lunch-with-maya-in-the-old-town', calendar_id: 'primary' }),
]
test('the brain moves it too: the strip is there, and somebody new in it never hides', async () => {
  thinks.push(asksToLook, asksToMove({}), () => [says('It waits for your yes.')])
  const [alone] = await cardsIn((await over((await ask('Could lunch be an hour later?')).id)).id)
  assert.deepEqual(
    [alone!.to, alone!.does, alone!.words],
    [[{ name: 'Maya Okafor', address: 'maya@example.com' }], 'Send', 'Lunch at two, not at one.'],
  )

  thinks.push(asksToLook, asksToMove({ attendees: ['maya@example.com', 'sam@example.com'] }), () => [says('It waits.')])
  const [both] = await cardsIn((await over((await ask('Make lunch an hour later, with Sam too.')).id)).id)
  assert.match(JSON.stringify(both!.to), /sam@example\.com/)

  // Nobody is told, so nobody stands there as if they were.
  thinks.push(asksToLook, asksToMove({ send_updates: 'none' }), () => [says('It waits.')])
  const [quiet] = await cardsIn((await over((await ask('Push lunch back, don’t tell Maya.')).id)).id)
  assert.deepEqual(
    [quiet!.to, quiet!.about, quiet!.more],
    [[], 'Lunch with Maya', [{ name: 'Who’s in it', is: 'Maya Okafor' }]],
  )
  assert.notEqual(quiet!.does, 'Send')
})
