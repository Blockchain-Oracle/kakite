import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asksToDraw, asksToSign } from '../src/signing/to-sign.ts'

test('Asking to draw round something hands them the pen', () => {
  for (const words of [
    'Let me draw round it',
    'I want to draw around this.',
    'I’ll circle it',
    'Can I draw a line round something?',
    'Okay, let me draw a circle around that please',
  ])
    assert.equal(asksToDraw(words), true, words)
})

test('Drawing something else is for the writer, not for the pen', () => {
  for (const words of ['Draw a cat', 'I will draw a picture for Ben', 'Let me draw', 'Sign this to me', 'Round it up'])
    assert.equal(asksToDraw(words), false, words)
  assert.equal(asksToSign('Let me draw round it'), false)
})
