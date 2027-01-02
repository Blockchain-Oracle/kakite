// The few words that are for whoever signs to you.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { saidToSigner } from '../../src/signing/to-sign.ts'

test('bigger and smaller, the way people say it', () => {
  for (const words of ['Bigger', 'Bigger, please.', 'A bit bigger', 'Make them bigger.', 'Too small.'])
    assert.equal(saidToSigner(words), 'bigger', words)
  for (const words of ['Smaller', 'A little smaller, please', 'Make her smaller.', 'Too big'])
    assert.equal(saidToSigner(words), 'smaller', words)
})

test('something else that is bigger is no word for them', () => {
  for (const words of ['Is the new flat bigger?', 'Make the text bigger', 'I need a bigger car'])
    assert.equal(saidToSigner(words), undefined, words)
})
