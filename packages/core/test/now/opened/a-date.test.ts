import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Piece } from '../../../src/asking/seeing.ts'
import { dateIn } from '../../../src/now/opened/a-date.ts'
import { messagesIn } from '../../../src/now/opened/written.ts'
import { a, ARTICLE, DISCORD, GMAIL, HERE, mail, RENT, text, unseen, WHATSAPP } from './windows.ts'

const find = (pieces: readonly Piece[]) => dateIn(messagesIn(pieces, HERE), HERE)
const DANIEL = 'Daniel Weber <daniel@example.com>',
  MONDAY = 'Mon, Dec 28, 7:20 PM (2 days ago)'
test('“Saturday at 7” in a mail: what it is, when, and where it stands', () => {
  assert.deepEqual(find(GMAIL), {
    said: 'Saturday at 7',
    isQuote: true,
    title: 'Dinner with Daniel',
    start: '2027-01-02T18:00:00.000Z',
    end: '2027-01-02T21:00:00.000Z',
    spots: [{ piece: 12, words: 'Saturday at 7' }],
  })
})
test('in a chat it’s the last thing somebody wrote', () => {
  for (const chat of [DISCORD, WHATSAPP]) {
    const its = find(chat)
    assert.equal(its?.said, 'Saturday at 7')
    assert.equal(its?.start, '2027-01-02T18:00:00.000Z')
    assert.match(its!.title, /^Dinner/)
  }
})
test('a date with its month needs nobody who wrote it', () => {
  const its = find([a('heading', 'The harbour choir'), text('We sing on Saturday 9 January at 19:00. Come early.')])
  assert.equal(its?.start, '2027-01-09T18:00:00.000Z')
  assert.equal(its?.said, 'Saturday 9 January at 19:00')
  assert.equal(its?.title, 'The harbour choir')
  // Nobody knows which Saturday that was.
  assert.equal(find([a('heading', 'The harbour choir'), text('We sing on Saturday at 19:00.')]), undefined)
})
test('62: what isn’t certain is never offered', () => {
  const of = (...words: string[]) => find(mail('Hello', DANIEL, MONDAY, ...words))
  for (const words of [
    'Can we do Friday at 6 or Saturday at 7?',
    'Please pay by Saturday at 7.',
    'It was lovely on Saturday at 7.',
    'Dinner on Saturday?',
    'Dinner at 7?',
    'The call is on Saturday at 7 EST.',
    'Dinner on Tuesday at 7!',
  ])
    assert.equal(of(words), undefined, words)
  assert.equal(find(RENT), undefined)
  assert.equal(find(ARTICLE), undefined)
  assert.equal(find([]), undefined)
})
test('somebody said another time after it', () => {
  const more = [...DISCORD.slice(0, -1), text('4:05 PM'), text('Or Friday at 6, or Sunday at 7?')]
  assert.equal(find(more), undefined)
  // And this changes nothing.
  assert.equal(find([...DISCORD.slice(0, -1), text('4:05 PM'), text('My brother cooks.')])?.said, 'Saturday at 7')
})
test('it has to be in front of them', () => {
  assert.equal(find(GMAIL.map((one) => (one.words.startsWith('Dinner at') ? unseen(one.words) : one))), undefined)
})
