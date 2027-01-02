import { test } from 'node:test'
import assert from 'node:assert/strict'
import { foundIn, sameAs } from '../../../src/now/opened/index.ts'
import { offerSays } from '../../../src/now/offered.ts'
import { a, GMAIL, HERE, mail, RENT, text } from './windows.ts'

const inGmail = { app: 'gmail' as const, name: 'mail.google.com' }
/** The same letter, and one more sentence with a time in it. */
const kinds = (pieces: typeof RENT) =>
  foundIn({ pieces: [...pieces, text('We hand over the keys on 9 January at 14:00.')], ...inGmail }, HERE).map(
    ({ offered }) => offered.kind,
  )
test('a date and a long letter, and what each of them says', () => {
  const [date, ...none] = foundIn({ pieces: GMAIL, ...inGmail }, HERE)
  assert.equal(none.length, 0)
  const its = offerSays(date!.offered)
  assert.equal(its.why, '“Saturday at 7”')
  assert.equal(its.what, 'Put it in your calendar?')
  const [letter] = foundIn({ pieces: RENT, ...inGmail }, HERE)
  assert.equal(offerSays(letter!.offered).why, 'The rent for your garage')
  assert.equal(letter!.offered.kind === 'letter' && letter!.offered.app, 'gmail')
  assert.notEqual(sameAs(date!), sameAs(letter!))
})
test('first it’s understood, and then it goes into a calendar', () => {
  const withoutDays = RENT.map((one) => ({
    ...one,
    words: one.words.replace('From the first of March the garage will therefore', 'The garage will therefore'),
  }))
  assert.deepEqual(kinds(withoutDays), ['letter', 'date'])
  // The new rent counts from another day, so it isn't certain which of them goes into a calendar.
  assert.deepEqual(kinds(RENT), ['letter'])
})
test('what’s open is a calendar already', () => {
  const pieces = [a('heading', 'Choir'), text('Choir on Saturday 9 January at 19:00')]
  assert.equal(foundIn({ pieces, name: 'example.com' }, HERE).length, 1)
  assert.equal(foundIn({ pieces, name: 'calendar.google.com' }, HERE).length, 0)
  assert.equal(foundIn({ pieces, name: 'Calendar', id: 'com.apple.iCal' }, HERE).length, 0)
  assert.equal(foundIn({ pieces, name: 'outlook.office.com', title: 'Calendar - Outlook' }, HERE).length, 0)
})
const boxes = (...all: string[]) => all.map((words) => ({ words, is: 'box', now: '' }))
const CARD = [a('heading', 'Get a library card'), ...boxes('Name', 'Street', 'Postcode', 'Date of birth', 'Phone')]
test('a page with many empty boxes, and the line goes under each of them that’s theirs or ours to fill in', () => {
  const [its, ...none] = foundIn({ pieces: CARD, name: 'library.example.com' }, HERE)
  assert.equal(none.length, 0)
  assert.equal(offerSays(its!.offered).why, 'Get a library card')
  assert.equal(offerSays(its!.offered).what, 'Shall I fill it in?')
  assert.deepEqual(
    its!.spots,
    [1, 2, 3, 4, 5].map((piece) => ({ piece })),
  )
  // Filled in already, by them or by their browser.
  const full = CARD.map((one) => ('now' in one && one.words !== 'Phone' ? { ...one, now: 'x' } : one))
  assert.equal(foundIn({ pieces: full, name: 'library.example.com' }, HERE).length, 0)
})
test('the number of a house is no hour', () => {
  const words =
    'Could we meet on Tuesday 12 January at 2:30 pm at our place, Kongens gate 14, second floor? Per from the print shop would come too.'
  const [its] = foundIn(
    {
      pieces: mail('Friday at the studio', 'Ingrid Berg <ingrid@example.com>', 'Mon, Dec 28, 7:20 PM', words),
      ...inGmail,
    },
    HERE,
  )
  assert.equal(its?.offered.kind === 'date' && its.offered.start, '2027-01-12T13:30:00.000Z')
  assert.equal(offerSays(its!.offered).why, '“Tuesday 12 January at 2:30 pm”')
})
