import { test } from 'node:test'
import assert from 'node:assert/strict'
import { typedTexts, type Typed } from '../../src/now/typed.ts'

/** An ordinary sentence has about five letters in a word. */
const wrote = (words: number, more: Partial<Typed> = {}): Typed => ({
  box: 1,
  letters: words * 5,
  words,
  signs: Math.round(words / 10),
  gone: 0,
  ...more,
})
test('63: forty words in one text, and not before', () => {
  const texts = typedTexts()
  assert.equal(texts.add(wrote(20, { length: 130 })), false)
  assert.equal(texts.add(wrote(19, { length: 250 })), false)
  assert.equal(texts.add(wrote(1, { length: 256 })), true)
})
test('each box has its own text, and one that was sent begins anew', () => {
  const texts = typedTexts()
  assert.equal(texts.add(wrote(39)), false)
  assert.equal(texts.add(wrote(39, { box: 2 })), false)
  assert.equal(texts.add(wrote(5, { length: 0 })), false, 'they sent it')
  assert.equal(texts.add(wrote(5, { box: 2 })), true)
})
test('once in a text, also when they go on writing', () => {
  const texts = typedTexts()
  assert.equal(texts.add(wrote(45, { length: 280 })), true)
  texts.mark(1)
  assert.equal(texts.add(wrote(60, { length: 650 })), false)
  assert.equal(texts.add(wrote(45, { length: 0 })), false, 'this one was sent, and isn’t written yet')
  assert.equal(texts.add(wrote(45, { length: 280 })), true, 'the next one is another text')
})
test('what they take out again doesn’t count', () => {
  const texts = typedTexts()
  assert.equal(texts.add(wrote(35, { length: 210 })), false)
  assert.equal(texts.add(wrote(6, { gone: 120, length: 130 })), false)
  assert.equal(texts.add(wrote(20, { length: 250 })), true)
})
test('code, an address and keys that only move the cursor aren’t writing', () => {
  for (const is of [
    { letters: 260, words: 42, signs: 240 },
    { letters: 900, words: 41, signs: 10 },
  ])
    assert.equal(typedTexts().add({ box: 1, gone: 0, ...is }), false)
})
