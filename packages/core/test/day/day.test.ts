import assert from 'node:assert/strict'
import { test } from 'node:test'
import { askedIn, thenAsked } from '../../src/day/asked.ts'
import { namedFrom } from '../../src/day/named.ts'
import { answerTo, partlySays } from '../../src/day/answer.ts'
import { nextIn, rowOf, rowsOf } from '../../src/day/rows.ts'
import type { Event } from '../../src/day/event.ts'
import { askedSays, freeSays, hourInWords, thingsSay } from '../../src/day/says.ts'
import { stripOf } from '../../src/day/strip.ts'
import { orderIn } from '../../src/sentence/order-in.ts'

const zone = 'Africa/Lagos',
  /** Wednesday, ten to six in the evening. */ now = Date.parse('2026-12-30T17:50:00+01:00'),
  here = { now, zone },
  AT = '5f0c3a52-6c1c-4b2f-9a55-0d1d2f6f7a10'
let n = 0
const event = (title: string, from: string, until: string, more: Partial<Event> = {}): Event => ({
  id: `e${++n}`,
  at: AT,
  app: 'googlecalendar',
  title,
  start: from.includes(':') ? `2026-12-31T${from}:00+01:00` : from,
  end: until.includes(':') ? `2026-12-31T${until}:00+01:00` : until,
  ...more,
})
const PRIYA = event('The new pictures', '10:00', '11:00', { who: [{ name: 'Priya' }] }),
  LUNCH = event('Lunch with Maya', '13:00', '14:30', { who: [{ name: 'Maya' }], where: 'By the river' }),
  YOGA = event('Yoga', '18:00', '20:00'),
  THURSDAY = [YOGA, LUNCH, PRIYA]
const asked = (said: string, when = here) => {
  const all = askedIn(said, when)
  assert.equal(all.length, 1, `${said}: ${JSON.stringify(all)}`)
  return all[0]!
}
const free = (said: string, events = THURSDAY, when = here) =>
  freeSays(asked(said, when), events, { ...when, isSure: true }).says

const at = (time: string) => Date.parse(`2026-12-31T${time}:00+01:00`),
  unsure = (events: Event[]) => freeSays(asked('tomorrow at four'), events, { ...here, isSure: false }).says,
  things = (said: string, events: Event[], when = here) => thingsSay(asked(said, when), events, when)

test('which time somebody asks about', () => {
  for (const [said, says] of [
    ['tomorrow at four', 'Tomorrow at four'],
    ['tomorrow', 'Tomorrow'],
    ['tonight', 'Tonight'],
    ['on friday afternoon', 'Friday afternoon'],
    ['tomorrow between two and four', 'Tomorrow from two to four'],
    ['between two and four tomorrow', 'Tomorrow from two to four'],
    ['from 2 to half past 3 on friday', 'Friday from two to half past three'],
    ['tomorrow for lunch', 'Tomorrow, for lunch'],
    ['on the 15th of january', '15 January'],
  ] as const)
    assert.equal(askedSays(asked(said), here), says, said)
  // Nobody guesses which seven o'clock.
  assert.deepEqual(
    askedIn('tomorrow at seven', here).map((one) => one.at),
    ['2026-12-31T06:00:00.000Z', '2026-12-31T18:00:00.000Z'],
  )
  assert.deepEqual(askedIn('next week', here), [])
})

test('is that time free', () => {
  assert.equal(free('tomorrow at four'), 'Yes, until six.')
  assert.equal(free('tomorrow at half past eight in the evening'), 'Yes, all evening.')
  assert.equal(free('tomorrow at one'), 'No, you have Lunch with Maya then.')
  // What ends at eleven isn't in the way at eleven.
  assert.equal(free('tomorrow at eleven'), 'Yes, until one.')
  assert.equal(free('tomorrow between three and five'), 'Yes, you’re free.')
  assert.equal(free('tomorrow afternoon'), 'You’re free until one and after half past two.')
  assert.equal(
    free('tomorrow'),
    'You’re free until ten, from eleven to one, from half past two to six and after eight.',
  )
  assert.equal(free('tomorrow for lunch'), 'No, you have Lunch with Maya then.')
  assert.equal(free('tomorrow', []), 'Yes, all day.')
  assert.equal(free('tonight'), 'Yes, all evening.')
  assert.equal(free('today', []), 'Yes, the rest of the day.')
})

test('what doesn’t take any time, as people write to cal.com about it', () => {
  const four = 'tomorrow at four'
  for (const more of [{ isFree: true }, { isPublic: true }, { says: 'waits' }] as const) {
    assert.equal(free(four, [event('A note', '2026-12-31', '2027-01-01', more)]), 'Yes, the rest of the day.')
    assert.equal(free(four, [event('A note', '15:00', '17:00', more)]), 'Yes, the rest of the day.')
  }
  assert.equal(free(four, [event('Vacation', '2026-12-29', '2027-01-04')]), 'No, you have Vacation all day.')
  // It ends on the morning after, so it isn't there any more on that day.
  assert.equal(free(four, [event('Vacation', '2026-12-29', '2026-12-31')]), 'Yes, the rest of the day.')
  assert.equal(
    free(four, [event('Drinks', '15:30', '17:00', { says: 'maybe' })]),
    'Maybe. You said maybe to Drinks then.',
  )
  // Over midnight, and begun the day before.
  assert.equal(
    free('tomorrow at one in the morning', [
      event('Night train', '', '', { start: '2026-12-30T22:00:00+01:00', end: '2026-12-31T06:00:00+01:00' }),
    ]),
    'No, you have Night train then.',
  )
  assert.equal(free(four, [event('', '15:30', '17:00')]), 'No, there’s something in your calendar then.')
})

test('a calendar that didn’t answer never makes somebody free', () => {
  assert.equal(unsure([]), 'I see nothing then.')
  assert.equal(unsure([event('Walk', '15:00', '17:00')]), 'No, you have Walk then.')
})

test('what there is that day', () => {
  assert.equal(things('tomorrow', THURSDAY), 'Two people tomorrow')
  assert.equal(things('tomorrow', [YOGA]), 'One thing tomorrow')
  assert.equal(things('tomorrow morning', THURSDAY), 'One person tomorrow morning')
  assert.equal(things('on friday', []), 'Nothing on Friday')
  const many = Array.from({ length: 9 }, (_, i) => ({ name: `Somebody ${i}` }))
  assert.equal(things('tomorrow', [event('All of us', '10:00', '11:00', { who: many }), YOGA]), 'Two things tomorrow')
  assert.equal(
    things('tomorrow', [event('New Year’s Eve', '2026-12-31', '2027-01-01', { isPublic: true })]),
    'Nothing tomorrow',
  )
  const onThursday = { now: Date.parse('2026-12-31T12:00:00+01:00'), zone }
  assert.equal(things('today', THURSDAY, onThursday), 'One more person today')
  assert.equal(
    things('today', THURSDAY, { ...onThursday, now: Date.parse('2026-12-31T21:00:00+01:00') }),
    'Nothing more today',
  )
})

test('the hours as people say them', () => {
  assert.deepEqual(
    ['18:00', '12:30', '12:00', '00:00', '16:15', '20:45'].map((time) => hourInWords(at(time), zone)),
    ['six', 'half past twelve', 'noon', 'midnight', 'a quarter past four', 'a quarter to nine'],
  )
})

test('the day as a strip', () => {
  const four = { from: Date.parse('2026-12-31T16:00:00+01:00'), until: Date.parse('2026-12-31T18:00:00+01:00') },
    { bars, hours, mark } = stripOf('2026-12-31', THURSDAY, zone, { marks: four, its: [LUNCH] }, false)
  assert.deepEqual(
    bars.map(({ name, face, isShort, isIt }) => [name, face, isShort, isIt]),
    [
      ['The new pictures', 'Priya', undefined, undefined],
      ['Lunch with Maya', 'Maya', undefined, true],
      ['Yoga', undefined, undefined, undefined],
    ],
  )
  assert.equal(bars[2]!.left, 10 / 15)
  assert.deepEqual(
    hours.map(({ says }) => says),
    ['8', '12', '20', '16'],
  )
  assert.equal(mark?.left, 8 / 15)
  // Early and late things make the strip longer, and two at once lie under each other.
  const early = stripOf(
    '2026-12-31',
    [event('Flight', '05:30', '08:30'), event('Packing', '08:00', '09:00')],
    zone,
    undefined,
    true,
  )
  assert.deepEqual(
    early.hours.map(({ says }) => says),
    ['5', '9', '1', '5', '9'],
  )
  assert.deepEqual(
    early.bars.map(({ lane, isShort }) => [lane, isShort]),
    [
      [0, true],
      [1, true],
    ],
  )
})

test('the sentences', () => {
  const mine = [{ app: 'googlecalendar', who: 'me@example.com', called: undefined, id: AT, mayRead: true }] as never,
    found = (said: string, more = {}) => orderIn(said, { ...here, mine, apps: [], ...more })
  for (const [said, asks, when] of [
    ['What do I have tomorrow?', 'has', { day: '2026-12-31' }],
    ['What’s on my calendar on Friday?', 'has', { day: '2027-01-01' }],
    ['What’s in my calendar tomorrow?', 'has', { day: '2026-12-31' }],
    ['Am I free at four?', 'free', { day: '2026-12-31', at: '2026-12-31T15:00:00.000Z' }],
    ['Am I free right now?', 'free', { day: '2026-12-30', at: new Date(now).toISOString() }],
    ['What’s on tomorrow?', 'has', { day: '2026-12-31' }],
    ['What do I have tomorrow on Google Calendar?', 'has', { day: '2026-12-31' }],
    ['What does my day look like?', 'has', { day: '2026-12-30' }],
    ['Do I have any plans tonight?', 'has', { day: '2026-12-30', part: 'evening' }],
    ['Am I free tomorrow at four?', 'free', { day: '2026-12-31', at: '2026-12-31T15:00:00.000Z' }],
    ['Do I have time on Friday afternoon?', 'free', { day: '2027-01-01', part: 'afternoon' }],
    [
      'Am I free tomorrow between two and four?',
      'free',
      { day: '2026-12-31', at: '2026-12-31T13:00:00.000Z', until: '2026-12-31T15:00:00.000Z' },
    ],
    ['Is Friday free?', 'free', { day: '2027-01-01' }],
    ['What’s next?', 'next', undefined],
    ['When is my next meeting?', 'next', undefined],
  ] as const)
    assert.deepEqual(found(said), { deed: 'day', with: { asks, ...(when && { when }), in: [AT] } }, said)
  // Which seven o'clock: two to press.
  assert.equal(found('Am I free tomorrow at seven?')?.which?.of.length, 2)
  // None is connected, a rule may not look, and it stands in a text box: to a friend.
  assert.equal(orderIn('Am I free tomorrow at four?', { ...here, mine: [] })?.with.in, 'googlecalendar')
  assert.equal(
    found('Am I free tomorrow at four?', { mine: [{ app: 'googlecalendar', id: AT, mayRead: false }] }),
    undefined,
  )
  assert.equal(found('Am I free tomorrow at four?', { isInBox: true }), undefined)
  // A week isn't a day, and this is about somebody else.
  for (const said of ['What do I have next week?', 'Is Maya free tomorrow at four?', 'Am I free to go?'])
    assert.equal(found(said), undefined, said)
})

const holiday = event('New Year’s Eve', '2026-12-31', '2027-01-01', { isPublic: true })
test('the same again, for another time', () => {
  const before = asked('tomorrow at four')
  assert.deepEqual(thenAsked('And on Friday?', before, here), { day: '2027-01-01' })
  assert.deepEqual(thenAsked('What about at five?', before, here), {
    day: '2026-12-31',
    at: '2026-12-31T16:00:00.000Z',
  })
  assert.deepEqual(thenAsked('And in the evening?', before, here), { day: '2026-12-31', part: 'evening' })
  for (const said of ['On Friday', 'And then?', 'And Maya?', 'What about next week?'])
    assert.equal(thenAsked(said, before, here), undefined, said)
})

test('who and where, under the strip', () => {
  const says = (one: Event) => {
      const { face, hour, says: its, small, isInStrip } = rowOf(one, zone)
      return [face ?? hour, its, small, isInStrip]
    },
    [ten, one] = ['10:00', '13:00'].map((time) =>
      new Date(`2026-12-31T${time}:00+01:00`).toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: zone,
      }),
    )
  assert.deepEqual(says(PRIYA), ['Priya', `Priya, ${ten}`, 'The new pictures', undefined])
  assert.deepEqual(says(LUNCH), ['Maya', `Lunch with Maya, ${one}`, 'By the river', undefined])
  assert.equal(says(YOGA)[3], true)
  assert.deepEqual(says(event('Vacation', '2026-12-31', '2027-01-02')).slice(0, 2), ['All day', 'Vacation'])
  const invited = event('Team lunch', '13:00', '14:00', {
    from: { name: 'Priya' },
    says: 'waits',
    who: [{ name: 'Priya' }, { name: 'Sam' }, { name: 'Ken' }],
    calendar: 'Work',
  })
  assert.equal(says(invited)[2], 'Priya, Sam and 1 more · Priya invites you · Work')
  assert.deepEqual(says(event('', '13:00', '14:00')).slice(0, 2), [one, 'Something without a name'])
  // A holiday stands last, and isn't counted.
  const rows = rowsOf(asked('tomorrow'), [holiday, ...THURSDAY], zone, new Set())
  assert.equal(rows.at(-1)?.says, 'New Year’s Eve')
})

test('what comes next, and who it is', () => {
  assert.equal(nextIn([holiday, ...THURSDAY], at('10:30'), zone), LUNCH)
  assert.equal(nextIn(THURSDAY, at('19:00'), zone), undefined)
  const dad = { words: 'Dad', body: { at: [{ app: 'Gmail', address: 'Dad@Example.com', times: 1, last: '' }] } },
    walk = event('Walk', '10:00', '11:00', { who: [{ name: 'dad@example.com', address: 'dad@example.com' }] })
  assert.deepEqual(namedFrom([dad] as never)(walk).who, [{ name: 'Dad', address: 'dad@example.com' }])
})

test('all of it together, ready to be drawn', () => {
  const sure = { ...here, isSure: true },
    has = answerTo('has', asked('tomorrow'), THURSDAY, sure)!
  assert.deepEqual([has.says, has.about, has.isFree], [undefined, 'Two people tomorrow', undefined])
  // Yoga can be read in the strip already, where there's room for its name.
  assert.deepEqual(
    has.rows.map(({ face, small, isInStrip }) => [face, small, isInStrip]),
    [
      ['Priya', 'The new pictures', undefined],
      ['Maya', 'By the river', undefined],
      [undefined, '', true],
    ],
  )
  const four = answerTo('free', asked('tomorrow at four'), THURSDAY, sure)!
  assert.deepEqual(
    [four.says, four.about, four.isFree, four.rows.length],
    ['Yes, until six.', 'Tomorrow at four', true, 0],
  )
  const one = answerTo('free', asked('tomorrow at one'), THURSDAY, sure)!
  assert.deepEqual(
    [one.isFree, one.strip.bars.map(({ isIt }) => isIt), one.rows.map(({ says, small }) => [says, small])],
    [undefined, [undefined, true, undefined], [['Maya', 'By the river']]],
  )
  assert.equal(answerTo('free', asked('tomorrow at four'), [], { ...sure, isSure: false })?.isFree, undefined)
  const next = answerTo('next', undefined, THURSDAY, sure)!
  assert.deepEqual([next.says, next.about, next.rows[0]?.says], ['The new pictures', 'Tomorrow at ten', 'Priya'])
  assert.equal(answerTo('next', undefined, [], sure), undefined)
  assert.equal(partlySays(['Google Calendar']), 'There’s something in Google Calendar I couldn’t read.')
})
