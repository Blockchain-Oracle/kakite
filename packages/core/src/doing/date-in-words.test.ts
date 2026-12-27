import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dateInWords } from './date-in-words.ts'

test('the form says which number is the day', () => {
  assert.equal(dateInWords('04/01/2027', 'Start date (DD/MM/YYYY)', 'en'), 'January 4')
  assert.equal(dateInWords('04/01/2027', 'Start date (MM/DD/YYYY)', 'en'), 'April 1')
  assert.equal(dateInWords('04/01/2027', 'Start date (DD/MM/YYYY)', 'es'), '4 de enero')
})
test('the numbers can only be read one way', () => {
  assert.equal(dateInWords('25/12/2026', 'Date', 'en'), 'December 25')
  assert.equal(dateInWords('12/25/2026', 'Date', 'en'), 'December 25')
  assert.equal(dateInWords('2027-01-04', 'Date', 'en'), 'January 4')
})
test('nothing is said when nobody can know, or when it is no day', () => {
  for (const text of ['04/01/2027', '31/02/2027', '0123 456 789', 'next Friday', '', '14 Palm Street']) assert.equal(dateInWords(text, 'Date', 'en'), undefined, text)
})
