import assert from 'node:assert/strict'
import { test } from 'node:test'
import { askedIn } from '../../src/day/asked.ts'
import { intoCalendar, type About } from '../../src/day/into-calendar.ts'

const zone = 'Europe/Berlin',
  here = { now: Date.parse('2026-12-30T17:48:00Z'), zone },
  DANIEL: About = {
    name: 'Daniel Berg',
    words: 'My brother cooks on Saturday at seven. Are you coming?',
    at: '2026-12-28T10:00:00Z',
  },
  MAYA: About = { name: 'Maya Cole', words: 'Lunch on Friday? Does one o’clock work?', at: '2026-12-30T10:00:00Z' }
const clock = (at: Date) =>
  at.toLocaleString('en-GB', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit' })
/** "I’ll come. | Dinner, Sat 19:00 to 22:00", and "I’ll come. | ?" when somebody has to think. */
function reads(said: string, about?: About) {
  const its = intoCalendar(said, here, about)
  if (!its) return undefined
  const { rest, put } = its
  return `${rest} | ${put ? `${put.title}, ${clock(put.start).replace(',', '')} to ${clock(put.end).slice(-5)}` : '?'}`
}

test('what’s for the calendar, and what’s left for whoever wrote', () => {
  for (const [said, is] of [
    ['Tell him I’ll come, and put dinner in my calendar.', 'Tell him I’ll come. | Dinner, Sat 19:00 to 22:00'],
    ['Put dinner in my calendar and tell him I’ll come.', 'Tell him I’ll come. | Dinner, Sat 19:00 to 22:00'],
    ['Yes, and put it in my calendar', 'Yes | Daniel, Sat 19:00 to 20:00'],
    ['I’ll come. Add dinner with him to my calendar.', 'I’ll come. | Dinner with Daniel, Sat 19:00 to 22:00'],
    ['I’ll be there at seven, put it on my calendar please', 'I’ll be there at seven | Daniel, Sat 19:00 to 20:00'],
    [
      'Yes, see you on Saturday! Put the date in my calendar.',
      'Yes, see you on Saturday! | Daniel, Sat 19:00 to 20:00',
    ],
    // They say when it is, and the letter only which day.
    ['Yes, and put it in my calendar at eight.', 'Yes. | Daniel, Sat 20:00 to 21:00'],
    ['Put dinner from six to ten in my calendar.', ' | Dinner, Sat 18:00 to 22:00'],
  ] as const)
    assert.equal(reads(said, DANIEL), is, said)
  assert.equal(
    reads('Yes, one is good. Put it in my calendar too.', MAYA),
    'Yes, one is good. | Lunch with Maya, Fri 13:00 to 14:30',
  )
})

test('the subject says it best, when it’s a name and no day', () => {
  const words = 'It begins on Saturday at seven. Are you coming?',
    title = (about: string) => intoCalendar('Put it in my calendar', here, { ...DANIEL, words, about })?.put?.title
  assert.equal(title('Tola’s birthday party on Saturday'), 'Tola’s birthday party')
  assert.equal(title('Saturday'), 'Daniel')
  assert.equal(title('Re: The keys'), 'Daniel')
})

test('without a letter they have to say what and when', () => {
  for (const [said, is] of [
    ['Put dinner with Daniel in my calendar on Saturday at seven.', ' | Dinner with Daniel, Sat 19:00 to 22:00'],
    ['Put dinner with Daniel on Saturday at seven in my calendar', ' | Dinner with Daniel, Sat 19:00 to 22:00'],
    ['Add yoga to my calendar tomorrow at six in the evening', ' | Yoga, Thu 18:00 to 19:00'],
    ['Put lunch in my calendar for Friday from one to two.', ' | Lunch, Fri 13:00 to 14:00'],
    ['Put the dentist in my calendar on the 12th of January at 9:30', ' | Dentist, Tue 09:30 to 10:30'],
    ['Put dinner in my calendar', ' | ?'],
    ['Put it in my calendar', ' | ?'],
    // Six in the morning, or in the evening?
    ['Add yoga to my calendar tomorrow at six', ' | ?'],
  ] as const)
    assert.equal(reads(said), is, said)
})

test('one that isn’t certain is found too, so it never goes to him as it stands', () => {
  for (const said of [
    'Yes, but at eight, and put it in my calendar.',
    'See you on Sunday. Add it to my calendar.',
    'I can’t come. Put it in my calendar.',
    'Tell him yes, and put dinner and the cinema in my calendar',
    'Yes, and put it in my calendar every Saturday',
    'Yes, put it in my work calendar',
    'Write that I’m with Daniel in my calendar',
  ])
    assert.match(reads(said, DANIEL) ?? '', /\| \?$/, said)
})

test('what’s said to him about a calendar is for him', () => {
  for (const said of [
    'Yes, and put it in your calendar.',
    'Did you put dinner in my calendar?',
    'I put dinner in my calendar and I will come',
    'Open my calendar',
  ])
    assert.equal(reads(said, DANIEL), undefined, said)
})

test('from six to ten is an evening as well as a morning', () => {
  const spans = askedIn('on saturday from six to ten', here).map(({ at, until }) =>
    [at, until].map((one) => clock(new Date(one!)).slice(-5)).join('–'),
  )
  assert.deepEqual(spans, ['06:00–10:00', '18:00–22:00'])
  assert.equal(askedIn('on saturday from 9am to 5pm', here).length, 1)
})
