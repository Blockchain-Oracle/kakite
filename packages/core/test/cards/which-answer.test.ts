import assert from 'node:assert/strict'
import { test } from 'node:test'
import { whichAnswer } from '../../src/cards/which-answer.ts'

const THREE = [
  { words: 'Yes, one o’clock is good. See you there!' },
  { words: 'I can’t this week, I’m sorry.' },
  { words: 'Friday is good, but one is too early for me. Can we say [what time?]?' },
]
test('the one they picked stays the one they picked, also with its gap filled or left out', () => {
  assert.equal(whichAnswer(THREE[1]!.words, THREE), 1)
  assert.equal(whichAnswer(THREE[2]!.words, THREE), 2)
  assert.equal(whichAnswer('Friday is good, but one is too early for me. Can we say two?', THREE), 2)
  assert.equal(whichAnswer('Friday is good, but one is too early for me.', THREE), 2)
})
test('words of their own are none of them', () => {
  assert.equal(whichAnswer('I’ll call you.', THREE), -1)
  assert.equal(whichAnswer('I’ll call you.', [{ words: '[When?]' }]), -1)
  assert.equal(whichAnswer(undefined, THREE), -1)
})
