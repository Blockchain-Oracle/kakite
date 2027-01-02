// What a question to several people is called where it lies.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { headOf, nameOfRound } from '../../src/inbox/round-says.ts'
import type { Round } from '../../src/inbox/round.ts'

const round = (words: string): Round => ({
  id: '1',
  words,
  asked: ['Daniel', 'Maya', 'Sam'].map((name) => ({ id: name, to: [{ name }], words }) as unknown as Round['asked'][0]),
})
const says = (words: string) => [headOf(round(words)), nameOfRound(round(words))]
test('what was asked stands on top, and what it’s about over it', () => {
  assert.deepEqual(says('Dinner at mine? Which evening can you come?'), ['Which evening?', 'Dinner at yours'])
  assert.deepEqual(says('What time works for you?'), ['What time?', 'Daniel, Maya and Sam'])
  assert.deepEqual(says('Lunch tomorrow? Can you come?'), ['Can you come?', 'Lunch'])
  // Too long to be read across the room, so it only says that something was asked.
  assert.deepEqual(says('Could you send me the pictures from last weekend at the lake?'), [
    'You asked three',
    'Daniel, Maya and Sam',
  ])
})
