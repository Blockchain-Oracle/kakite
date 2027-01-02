import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wantsNothingWritten } from '../../src/talk/unwritten.ts'

test('they don’t want it written down, in any words people use for it', () => {
  for (const words of [
    'Please don’t write this down.',
    'Don’t write that down, okay?',
    'So don’t write down what I tell you now.',
    'I’d rather you didn’t write this down.',
    'Could you not record this?',
    'Can you stop recording me?',
    'Stop writing it down.',
    'I don’t want you to write this down.',
    'I do not want this to be recorded.',
    'This is off the record.',
    'Let’s keep this between us.',
    'It stays between you and me.',
    'Please don’t take any notes.',
    'My sister is ill. Please don’t write that down.',
  ])
    assert.equal(wantsNothingWritten(words), true, words)
})
test('and what only sounds like it is no such wish', () => {
  for (const words of [
    'I didn’t write it down, sorry.',
    'We never record it.',
    'He didn’t write that.',
    'Write it down, please.',
    'Did you write this down?',
    'Don’t write to her today.',
    'Don’t forget it.',
    'It’s not written in the letter.',
    'The shop is between the bank and us.',
    'I keep my notes at home.',
  ])
    assert.equal(wantsNothingWritten(words), false, words)
})
