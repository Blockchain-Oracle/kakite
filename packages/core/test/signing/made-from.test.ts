import assert from 'node:assert/strict'
import { test } from 'node:test'
import { madeFrom } from '../../src/signing/made-from.ts'

const letter = [
  'Dear tenant,',
  'We write further to our annual review of charges.',
  'The monthly licence fee for the above premises shall be revised upward by $14.50 with effect from 1 April.',
  'Kindly acknowledge receipt of this notice in writing no later than close of business on Thursday.',
  'Any queries arising from the foregoing should be directed to your account manager, Ms Maya Cole.',
  'Yours faithfully,',
  'Harbor Garages',
]
const from = (said: string) => madeFrom(said, letter)

test('a shorter one is about the sentence it was made from', () => {
  assert.equal(from('The new rent is $14.50 more.'), 2)
  assert.equal(from('From 1 April you pay $14.50 more a month.'), 2)
  assert.equal(from('Call Maya if you have a question.'), 4)
  assert.equal(from('Write back before Thursday.'), 3)
})
test('the very same one is itself', () => assert.equal(from('Yours faithfully,'), 5))
test('nobody guesses', () => {
  assert.equal(from('That’s all.'), undefined)
  assert.equal(from('You have to answer.'), undefined)
  assert.equal(madeFrom('The rent is $14.50 more.', ['Rent: $14.50', 'The rent goes up by $14.50.']), undefined)
})
