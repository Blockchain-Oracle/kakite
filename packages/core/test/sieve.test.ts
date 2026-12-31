// Words of a song must not come through, and nothing that somebody said may be lost. So this has a test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Hearing } from '../src/hearing/ear.ts'
import { PLAYS } from '../src/hearing/numbers.ts'
import { newSieve } from '../src/hearing/plays.ts'

const said = (id: string, words: string, isFinal = true): Hearing => ({ id, words, isFinal })
const make = () => {
  const came: string[] = []
  return { came, sieve: newSieve({ hears: ({ words }) => came.push(words) }) }
}

test('the first words wait until it’s sure that somebody talks, and then they come too', () => {
  const { came, sieve } = make()
  sieve.hears(said('a', 'Don’t', false), 100)
  sieve.hears(said('a', 'Don’t come at three'), 900)
  sieve.hears(said('b', 'Come', false), 1_200)
  assert.deepEqual(came, [])
  sieve.talks(true, 1_500)
  assert.deepEqual(came, ['Don’t come at three', 'Come'])
})
test('a sentence that was begun is finished, also when the music comes over it', () => {
  const { came, sieve } = make()
  sieve.talks(true, 0)
  sieve.hears(said('a', 'Bring fourteen', false), 100)
  sieve.talks(false, 200)
  sieve.hears(said('a', 'Bring fourteen eggs'), 300)
  sieve.hears(said('b', 'La la la'), 400)
  assert.deepEqual(came, ['Bring fourteen', 'Bring fourteen eggs'])
})
test('the words of a song are gone after a while, and nothing is while nobody can tell yet', () => {
  const { came, sieve } = make()
  sieve.hears(said('a', 'Hello'), 0)
  sieve.talks(undefined, PLAYS.heldMs * 5)
  sieve.talks(true, PLAYS.heldMs * 5)
  assert.deepEqual(came, ['Hello'])
  sieve.talks(false, 100_000)
  sieve.hears(said('b', 'La la la'), 100_000)
  sieve.talks(false, 100_001 + PLAYS.heldMs)
  sieve.talks(true, 100_002 + PLAYS.heldMs)
  assert.deepEqual(came, ['Hello'])
})
