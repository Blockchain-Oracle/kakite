// "Friday or Monday?" Only what was really read twice, and differently, is ever asked.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eitherOf } from '../src/signing/second-reading.ts'

const FRIDAY = 'Can we meet on Friday?'

test('two readings that differ in one word: those two are asked', () => {
  assert.deepEqual(eitherOf('can we meet Friday', 'Can we meet on Monday?', FRIDAY), { was: 'Friday', other: 'Monday' })
})
test('both say the same: nobody is asked', () => {
  assert.equal(eitherOf(FRIDAY, 'Can we meet on Friday', FRIDAY), undefined)
})
test('more than one word is different: there’s nothing to pick from two', () => {
  assert.equal(eitherOf('Ask Maria on Friday.', 'Ask Marta on Monday.', 'Ask Maria on Friday.'), undefined)
})
test('a word that only one of them has has no other', () => {
  assert.equal(eitherOf('We don’t meet on Friday.', 'We meet on Friday.', 'We don’t meet on Friday.'), undefined)
})
test('the word isn’t in what was written, or twice: it couldn’t be changed for sure', () => {
  assert.equal(eitherOf(FRIDAY, 'Can we meet on Monday?', 'Can we meet then?'), undefined)
  assert.equal(eitherOf('Friday, yes, Friday.', 'Monday, yes, Monday.', 'Friday, yes, Friday.'), undefined)
})
