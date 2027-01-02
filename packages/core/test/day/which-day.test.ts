// Which days somebody can, out of what they wrote. Every sentence here that isn't certain has to come to nothing: what's said about it is said about somebody else.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asksWhichDay, daysIn, partAsked } from '../../src/day/which-day.ts'

const zone = 'Europe/London',
  /** A Wednesday evening. */ at = '2026-12-30T17:00:00Z',
  here = { now: Date.parse('2026-12-31T10:00:00Z'), zone },
  EVENING = { words: 'Dinner at mine? Which evening can you come?', at },
  [THU, FRI, SAT, SUN] = ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']
const said = (words: string, question = EVENING, when = '2026-12-30T19:00:00Z') =>
  daysIn([{ words, at: when }], question, here)
const two = (one: string, other: string) =>
  daysIn(
    [one, other].map((words) => ({ words, at: '2026-12-30T19:00:00Z' })),
    EVENING,
    here,
  )

test('a question about a day, and which part of it', () => {
  for (const words of ['Which evening can you come?', 'What day is good?', 'Dinner? When can you come?'])
    assert.equal(asksWhichDay(words), true, words)
  for (const words of ['Can you come on Sunday?', 'Which film?', 'What do you think?'])
    assert.equal(asksWhichDay(words), false, words)
  assert.deepEqual([partAsked(EVENING.words), partAsked('Which day?')], ['evening', undefined])
})
test('the days they can', () => {
  for (const [words, can] of [
    ['Sunday is good.', [SUN]],
    ['Sunday, after six', [SUN]],
    ['Friday or Sunday works. I’ll bring a cake!', [FRI, SUN]],
    ['Hi Ola, Sunday would be lovely. Thanks! Maya', [SUN]],
    ['Yes! Sunday', [SUN]],
    ['The 3rd is perfect', [SUN]],
    ['Tomorrow works!', [THU]],
    ['Can I bring Ben? Sunday works', [SUN]],
    ['Any evening works for me.', 'any'],
    ['Whenever you like', 'any'],
    ['I’m free all week.', 'any'],
    ['None, sorry', []],
    ['I can’t come, sorry.', []],
  ] as const)
    assert.deepEqual(said(words)?.can, can, words)
})
test('the days they can’t', () => {
  for (const [words, its] of [
    ['Any day but Saturday!', { can: 'any', not: [SAT] }],
    ['Any day except Friday and Saturday', { can: 'any', not: [FRI, SAT] }],
    ['I can’t on Friday or Saturday, but Sunday is fine', { can: [SUN], not: [FRI, SAT] }],
    ['I’m busy on Friday, free on Sunday', { can: [SUN], not: [FRI] }],
    ['I can do Sunday but not Friday', { can: [SUN], not: [FRI] }],
    ['Not Friday, Saturday or Sunday', { not: [FRI, SAT, SUN] }],
    // That says nothing about the other days.
    ['I can’t do Friday.', { not: [FRI] }],
  ] as const)
    assert.deepEqual(said(words), its, words)
})
test('whatever isn’t certain is nothing', () => {
  for (const words of [
    'Sunday, if my sister is back',
    'Maybe Sunday?',
    'Sunday? Not sure yet',
    'I think Sunday',
    'Sunday morning',
    'Sunday at 2',
    'next Sunday',
    'I’m away until Saturday',
    'I am free from Sunday',
    'Sunday. Ben can’t come though.',
    'Sunday. Sorry, Friday.',
    'No, Friday',
    'Not Sunday, Friday',
    'Sunday works. Sunday doesn’t.',
    // It was asked on one, so it's that day or a week later.
    'Wednesday',
    'Dinner sounds great, I love your food',
  ])
    assert.equal(said(words), undefined, words)
})
test('a weekday has to be the same one from the question and from the answer', () => {
  assert.equal(said('Sunday', EVENING, '2027-01-04T10:00:00Z'), undefined, 'written after that Sunday')
  const nextWeek = { words: 'Which evening next week can you come?', at }
  assert.deepEqual(said('Friday', nextWeek)?.can, ['2027-01-08'])
})
test('everything they wrote counts, one after the other', () => {
  assert.deepEqual(two('Friday works', 'Or Sunday')?.can, [FRI, SUN])
  assert.equal(two('Sunday', 'Oh no, I have to work on Sunday'), undefined)
})
