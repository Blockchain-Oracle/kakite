// "When can I have lunch with Maya next week?": three times that are free, each on another day, and the words that ask for them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { besideTime } from '../../src/day/beside-time.ts'
import type { Event } from '../../src/day/event.ts'
import { timesFor } from '../../src/day/find-times.ts'
import { rangeIn, thenRange } from '../../src/day/range.ts'
import { clockOf } from '../../src/day/says.ts'
import {
  aboutOf,
  asksFor,
  asksWhich,
  freeTimesSay,
  noTimeSays,
  saysLetChoose,
  weDo,
  weDoFor,
} from '../../src/day/together.ts'
import type { Person } from '../../src/memory/keeping.ts'
import { orderIn } from '../../src/sentence/order-in.ts'
import { logoOf } from '../../src/sentence/which.ts'

const zone = 'Africa/Lagos',
  /** Wednesday, ten to six in the evening. */ now = Date.parse('2026-12-30T17:50:00+01:00'),
  here = { now, zone },
  AT = '5f0c3a52-6c1c-4b2f-9a55-0d1d2f6f7a10'
let n = 0
const busy = (day: string, from: string, until: string, more: Partial<Event> = {}): Event => ({
  id: `e${++n}`,
  at: AT,
  app: 'googlecalendar',
  title: 'Busy',
  start: `${day}T${from}:00+01:00`,
  end: `${day}T${until}:00+01:00`,
  ...more,
})
const at = (day: string, time: string) => Date.parse(`${day}T${time}:00+01:00`),
  range = (said: string) => {
    const is = rangeIn(said, here)
    assert.ok(is, said)
    return is
  },
  times = (what: string, said: string, events: Event[] = [], when = here) =>
    timesFor(what, range(said), events, when).map(({ day, from }) => `${day.slice(5)} ${clockOf(from, zone)}`),
  clock = (time: string) => clockOf(Date.parse(`2026-12-30T${time}:00+01:00`), zone),
  is = (...all: [string, string][]) => all.map(([day, time]) => `${day} ${clock(time)}`),
  who = (id: string, words: string, name?: string): Person => ({
    id,
    words,
    body: { ...(name && { name }), from: { at: '2026-12-01T00:00:00.000Z', by: 'signed' } },
  }),
  MAYA = '5f0c3a52-6c1c-4b2f-9a55-0d1d2f6f7a11',
  DAD = '5f0c3a52-6c1c-4b2f-9a55-0d1d2f6f7a12',
  PEOPLE = [who(MAYA, 'Maya', 'Maya Okafor'), who(DAD, 'Dad', 'Peter Obi')],
  order = (words: string, people = PEOPLE) =>
    orderIn(words, {
      now,
      zone,
      apps: [],
      people,
      mine: [{ app: 'googlecalendar', who: 'me@example.com', id: AT, mayRead: true }],
      isInBox: false,
      can: () => true,
    })

test('which days “next week” and the others are', () => {
  for (const [said, from, to, says] of [
    ['next week', '2027-01-04', '2027-01-10', 'next week'],
    ['this week', '2026-12-30', '2027-01-03', 'this week'],
    ['the week after next', '2027-01-11', '2027-01-17', 'the week after next'],
    ['at the weekend', '2027-01-02', '2027-01-03', 'this weekend'],
    ['next month', '2027-01-01', '2027-01-31', 'next month'],
    ['in the next two weeks', '2026-12-31', '2027-01-13', 'in the next two weeks'],
    ['in the next few days', '2026-12-31', '2027-01-04', 'in the next few days'],
    ['soon', '2026-12-31', '2027-01-06', undefined],
    ['on saturday', '2027-01-02', '2027-01-02', undefined],
  ] as const) {
    const its = range(said)
    assert.deepEqual([its.from, its.to, its.says], [from, to, says], said)
  }
  assert.equal(range('on friday evening').part, 'evening')
  // An hour is a time already, and which weekend is the next one, nobody knows.
  for (const said of ['tomorrow at four', 'next weekend', 'next year'])
    assert.equal(rangeIn(said, here), undefined, said)
})

test('the usual hour, one a day, and not three days in a row', () => {
  assert.deepEqual(times('we have lunch', 'next week'), is(['01-04', '13:00'], ['01-06', '13:00'], ['01-08', '13:00']))
  assert.deepEqual(times('we have dinner', 'this weekend'), is(['01-02', '19:00'], ['01-03', '19:00']))
  // What's in the way moves it by as little as it can, or to another day.
  assert.deepEqual(
    times('we have lunch', 'next week', [
      busy('2027-01-04', '11:00', '16:00'),
      busy('2027-01-06', '08:00', '18:00'),
      busy('2027-01-07', '14:00', '15:00'),
    ]),
    is(['01-05', '13:00'], ['01-07', '12:30'], ['01-08', '13:00']),
  )
})
test('Saturday and Sunday only fill up what the week has no room for', () => {
  const week = ['04', '05', '06', '07'].map((day) => busy(`2027-01-${day}`, '08:00', '20:00'))
  assert.deepEqual(
    times('we have lunch', 'next week', week),
    is(['01-08', '13:00'], ['01-09', '13:00'], ['01-10', '13:00']),
  )
  assert.deepEqual(
    times('we have lunch', 'next week', [
      ...week,
      busy('2027-01-08', '08:00', '20:00'),
      busy('2027-01-09', '08:00', '20:00'),
      busy('2027-01-10', '08:00', '20:00'),
    ]),
    [],
  )
})
test('never in the past, and never in an hour from now', () => {
  const morning = { now: Date.parse('2026-12-30T10:30:00+01:00'), zone }
  assert.deepEqual(
    timesFor('we have lunch', range('today'), [], morning).map(({ from }) => clockOf(from, zone)),
    [clock('13:30')],
  )
  assert.deepEqual(times('we have lunch', 'today'), [])
  // What they marked as free isn't in the way.
  assert.deepEqual(
    times('we have lunch', 'on saturday', [busy('2027-01-02', '08:00', '20:00', { isFree: true })]),
    is(['01-02', '13:00']),
  )
})

test('what they want to do, and how it’s asked', () => {
  const tuesday = at('2027-01-05', '13:00'),
    thursday = at('2027-01-07', '12:30')
  assert.equal(asksFor('we have lunch', tuesday, here), 'Can we have lunch on Tuesday at one?')
  assert.equal(asksFor('I call you', thursday, here), 'Can I call you on Thursday 7 January at half past twelve?')
  assert.equal(asksFor('we have dinner', at('2026-12-30', '21:00'), here), 'Can we have dinner today at nine?')
  // The week is said already. Of a month there are four Fridays.
  const all = [tuesday, thursday, at('2027-01-08', '13:00')]
  assert.equal(
    asksWhich('we have lunch', all, range('next week'), here),
    'Can we have lunch next week? Tuesday at one, Thursday at half past twelve or Friday at one.',
  )
  assert.equal(
    asksWhich('we have lunch', all.slice(0, 2), range('next month'), here),
    'Can we have lunch next month? Tuesday at one or Thursday 7 January at half past twelve.',
  )
  assert.equal(
    freeTimesSay([tuesday, thursday], here),
    'You’re free on Tuesday at one or Thursday 7 January at half past twelve.',
  )
  assert.deepEqual(['lunch', 'a walk', 'a quick call', 'my birthday'].map(weDoFor), [
    'we have lunch',
    'we meet for a walk',
    'we have a quick call',
    undefined,
  ])
  assert.deepEqual([weDo('play tennis'), weDo('pick up her things')], ['we play tennis', undefined])
  assert.deepEqual(['we have lunch', 'we meet for a walk', 'we meet'].map(aboutOf), ['Lunch', 'Walk', 'Can we meet?'])
  assert.equal(noTimeSays('we have lunch', range('next week'), here), 'You have no time for lunch next week.')
  assert.equal(noTimeSays('we meet', range('on saturday'), here), 'You have no time on Saturday.')
})

test('whoever is asked can choose, and another week is one more question', () => {
  for (const said of ['Let Maya choose.', 'Let her choose', 'Maya can pick one.', 'They should decide.'])
    assert.ok(saysLetChoose(said, 'Maya'), said)
  for (const said of ['Let Tola choose.', 'Maya', 'Let me choose.', 'Choose Tuesday.'])
    assert.ok(!saysLetChoose(said, 'Maya'), said)
  assert.deepEqual(thenRange('And the week after next?', here), range('the week after next'))
  assert.deepEqual(thenRange('What about this weekend?', here), range('this weekend'))
  assert.equal(thenRange('And Maya?', here), undefined)
})

test('the picked time lies in its day, and nobody is called free by a calendar that wasn’t read', () => {
  const time = { from: at('2027-01-05', '13:00'), until: at('2027-01-05', '14:30') },
    walk = busy('2027-01-05', '09:00', '11:00', { title: 'Walk' }),
    yoga = busy('2027-01-05', '13:30', '14:30', { title: 'Yoga' }),
    beside = (events: Event[], isSure = true) => besideTime(time, events, { ...here, isSure })
  assert.deepEqual([beside([walk]).about, beside([walk]).isFree], ['You’re free then', true])
  assert.deepEqual([beside([walk], false).about, beside([walk], false).isFree], ['I see nothing then', undefined])
  assert.deepEqual([beside([walk, yoga]).about, beside([walk, yoga]).isFree], ['You have Yoga then', undefined])
  assert.equal(beside([walk]).strip.bars.length, 1)
})

test('rule 75: the picture beside their face is the app they’d be written to in', () => {
  const places = [
      { app: 'WhatsApp', key: 'whatsapp', times: 9, last: '2026-12-29T10:00:00Z' },
      { app: 'Gmail', key: 'gmail', address: 'maya@example.com', times: 2, last: '2026-12-20T10:00:00Z' },
    ],
    apps = [{ id: 'gmail', name: 'Gmail' }]
  assert.equal(logoOf(places, apps, true), 'whatsapp')
  assert.equal(logoOf(places, apps, false), 'gmail')
  assert.equal(logoOf(undefined, apps, false), undefined)
})

test('rule 10: it’s understood without anybody thinking, when it’s clear who they mean', () => {
  const next = range('next week')
  for (const [words, what, id, when] of [
    ['When can I have lunch with Maya next week?', 'we have lunch', MAYA, next],
    ['When can I have lunch next week with Maya?', 'we have lunch', MAYA, next],
    ['When can Maya and I have lunch?', 'we have lunch', MAYA, range('soon')],
    ['When am I free for a walk with Maya Okafor this weekend?', 'we meet for a walk', MAYA, range('this weekend')],
    ['When do I have time to play tennis with my dad?', 'we play tennis', DAD, range('soon')],
    ['Find a time for lunch with Maya next week.', 'we have lunch', MAYA, next],
    ['When can I call Dad tomorrow?', 'I call you', DAD, range('tomorrow')],
    ['When can I meet Maya?', 'we meet', MAYA, range('soon')],
  ] as const) {
    const found = order(words)
    assert.equal(found?.deed, 'times', words)
    assert.deepEqual(found.with, { what, who: id, when, in: [AT] }, words)
  }
  for (const words of [
    'When can I have lunch with Priya next week?',
    'When can I have lunch with Maya and Dad next week?',
    'When can I have lunch with Maya tomorrow at four?',
    'When can I have lunch?',
    'When can I pick up my car with Dad?',
    'When can I have lunch with her next week?',
  ])
    assert.notEqual(order(words)?.deed, 'times', words)
  // Two of them: which one is asked, and never guessed.
  const sams = order('When can I meet Sam?', [who(MAYA, 'Sam', 'Sam Lee'), who(DAD, 'Sam', 'Sam Wolf')])
  assert.deepEqual(
    sams?.which?.of.map(({ says }) => says),
    ['Sam Lee', 'Sam Wolf'],
  )
})
