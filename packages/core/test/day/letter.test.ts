import assert from 'node:assert/strict'
import { test } from 'node:test'
import { besideLetter } from '../../src/day/beside-letter.ts'
import type { Event } from '../../src/day/event.ts'
import { dayOfPromise, timeIn } from '../../src/day/in-letter.ts'

const zone = 'Europe/Berlin',
  /** Monday, eleven o'clock. */ MONDAY = '2026-12-28T10:00:00Z',
  here = { now: Date.parse('2026-12-28T12:00:00Z'), zone }
/** "Sat 19:00", "Fri morning", "Fri lunch", "Tue" */
function reads(words: string, about?: string, at = MONDAY) {
  const its = timeIn({ words, about, at }, here)
  if (!its) return undefined
  const day = new Date(`${its.day}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short' }),
    clock =
      its.at && new Date(its.at).toLocaleTimeString('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' })
  return [day, clock ?? its.part ?? its.meal].filter(Boolean).join(' ')
}

test('the time somebody writes about', () => {
  for (const [words, is] of [
    ['My brother cooks on Saturday at seven. Are you coming?', 'Sat 19:00'],
    ['Lunch on Friday? Does one o’clock work?', 'Fri 13:00'],
    ['Breakfast on Sunday at nine?', 'Sun 09:00'],
    ['Are you around this afternoon?', 'Mon afternoon'],
    ['Lunch on Friday?', 'Fri lunch'],
    ['Coffee tomorrow? I’d love to see you.', 'Tue'],
    ['Can we move our call to Thursday at 11?', 'Thu 11:00'],
    // What's over and what's due by then says nothing about it.
    ['We met on Monday at 3. Are you coming on Saturday at seven?', 'Sat 19:00'],
    ['We need the report by Tuesday. Lunch on Friday? Does one o’clock work?', 'Fri 13:00'],
    ['I had to move the dinner to Saturday at 8. Is that okay?', 'Sat 20:00'],
    // How many, how much, and what it was before.
    ['There are 9 of us. Are you coming on Saturday at seven?', 'Sat 19:00'],
    ['The room costs 14 euros an hour. Dinner on Saturday at seven?', 'Sat 19:00'],
    ['It’s $7 a person. Dinner on Saturday at eight?', 'Sat 20:00'],
    ['Can we meet on Thursday at 11 instead of 10?', 'Thu 11:00'],
  ] as const)
    assert.equal(reads(words), is, words)
})

test('when it isn’t certain there’s none', () => {
  for (const words of [
    'They’re done. When do you have time?',
    'Are you free on Friday at one or Saturday at seven?',
    'Lunch on Friday at one? Or dinner on Saturday at seven?',
    'Can you send it by Friday?',
    'Did you get the pictures from Friday?',
    'Can you send me 3 pictures on Friday?',
    'It was great on Saturday. When can we meet again?',
    'Did you have fun on Saturday at seven?',
    // Seven in the morning, or in the evening?
    'The train leaves on Saturday at seven. Can you drive me?',
    // Another time than here.
    'Can we meet tomorrow at 3pm EST?',
    'Can we talk on Thursday at 3pm Berlin time?',
    'Can we talk on Thursday at 3, my time?',
    'See you on Friday!',
    'May I ask you something?',
  ])
    assert.equal(reads(words), undefined, words)
})

test('their “tomorrow” counts from the day they wrote it', () => {
  const SUNDAY = '2026-12-27T10:00:00Z'
  assert.equal(reads('Can you call me tomorrow at four?', undefined, SUNDAY), 'Mon 16:00')
  assert.equal(reads('Can you call me tomorrow at four?', undefined, '2026-12-26T10:00:00Z'), undefined)
  // The day can stand in the subject, and not in the one of an old letter.
  assert.equal(reads('Does one o’clock work?', 'Lunch on Friday'), 'Fri 13:00')
  assert.equal(reads('Does one o’clock work?', 'Re: Lunch on Wednesday'), undefined)
  assert.equal(reads('Can you call me at four?'), 'Mon 16:00')
  assert.equal(
    timeIn({ words: 'Does four o’clock work?', at: MONDAY, isLater: true }, here),
    undefined,
    'the day was said before',
  )
})

const on = (title: string, from: string, until: string, more: Partial<Event> = {}): Event => ({
    id: title,
    at: 'one',
    app: 'googlecalendar',
    title,
    start: new Date(`2027-01-02T${from}:00+01:00`).toISOString(),
    end: new Date(`2027-01-02T${until}:00+01:00`).toISOString(),
    ...more,
  }),
  MARKET = on('Market', '10:00', '13:00'),
  BIRTHDAY = on('Tola’s birthday', '18:30', '23:00'),
  beside = (words: string, events: Event[], isSure = true) =>
    besideLetter(timeIn({ words, at: MONDAY }, here)!, events, { ...here, isSure }),
  SEVEN = 'My brother cooks on Saturday at seven. Are you coming?'

test('what stands under their letter', () => {
  const free = beside(SEVEN, [MARKET])
  assert.deepEqual([free.about, free.isFree, free.strip.bars.length], ['You’re free at seven', true, 1])
  const { mark } = free.strip
  // Two hours of the fifteen that are drawn.
  assert.equal(Math.round(mark!.width * 15), 3)

  const busy = beside(SEVEN, [MARKET, BIRTHDAY])
  assert.deepEqual([busy.about, busy.isFree], ['You have Tola’s birthday then', undefined])
  assert.deepEqual(
    busy.strip.bars.map(({ isIt }) => isIt),
    [undefined, true],
  )
  assert.equal(beside(SEVEN, [{ ...BIRTHDAY, says: 'maybe' }]).about, 'You said maybe to Tola’s birthday then')
  assert.equal(beside('Are you free on Saturday morning?', []).about, 'You’re free all morning')
  assert.equal(beside('Lunch on Saturday?', [BIRTHDAY]).about, 'You’re free for lunch')
  assert.equal(beside('Coffee on Saturday?', [MARKET, BIRTHDAY]).about, 'Two things on Saturday')
  assert.match(beside(SEVEN, [MARKET]).told, /^10:00 ?(?:AM)?, Market$/)
})

test('a calendar that didn’t answer calls nobody free', () => {
  const { about, isFree } = beside(SEVEN, [], false)
  assert.deepEqual([about, isFree], ['I see nothing then', undefined])
})

test('what somebody promised for a day goes on that day, also without an hour', () => {
  for (const [words, is] of [
    ['Send the design on Friday', '2027-01-01'],
    ['Finish the first page tomorrow.', '2026-12-29'],
    ['Write the words by Friday', '2027-01-01'],
    ['Call the printer on Wednesday at three', '2026-12-30'],
    // No day, or it only says which pictures.
    ['Write the words for the first page', undefined],
    ['Look at the pictures from Friday', undefined],
    ['Send what we wrote on Friday', undefined],
  ] as const)
    assert.equal(dayOfPromise(words, MONDAY, here)?.day, is, words)
  // The list is opened a week later. Nobody puts something into a day that's gone.
  assert.equal(dayOfPromise('Send it on Tuesday', MONDAY, { now: Date.parse('2027-01-04T09:00:00Z'), zone }), undefined)
})
