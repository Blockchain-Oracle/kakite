import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LOOKS_PER_SECOND } from '../constants/videos.ts'
import { type Stretch, nextPart } from './parts.ts'

/** Seconds of signing (60) and resting (0), one after the other. */
const film = (...stretches: [up: number, seconds: number][]) => stretches.flatMap(([up, seconds]) => Array<number>(seconds * LOOKS_PER_SECOND).fill(up))

/** As it goes in the app: looked at a bit at a time, cut as soon as it can be. */
function partsOf(hands: number[]) {
  const parts: Stretch[] = []
  let from = 0
  for (let seen = 1; seen <= hands.length; seen++) {
    const isAll = seen === hands.length
    for (let next = nextPart(hands.slice(0, seen), from, isAll); next && from < hands.length; next = nextPart(hands.slice(0, seen), from, isAll)) {
      if (next.part) parts.push(next.part)
      if (next.upTo <= from) break
      from = next.upTo
    }
  }
  return parts
}

test('cuts in the first rest after three seconds', () => {
  const parts = partsOf(film([60, 2], [0, 0.5], [60, 2], [0, 1], [60, 5], [0, 1]))
  assert.deepEqual(parts.map(({ to }) => to), [5, 11.1])
})

test('one look that missed the hand is no rest', () => {
  const [first] = partsOf(film([60, 4], [0, 0.25], [60, 3], [0, 1], [60, 3]))
  assert.equal(first?.to, 7.75)
})

test('leaves out a long time without signing', () => {
  const parts = partsOf(film([0, 20], [60, 6], [0, 30], [60, 6], [0, 10]))
  assert.equal(parts.length, 2)
  assert.ok(parts.every(({ from, to }) => to - from < 8))
  assert.ok((parts[0]?.from ?? 0) >= 19)
})

test('someone who never rests is still cut before the reader’s limit', () => {
  const parts = partsOf(film([60, 90]))
  assert.ok(parts.length >= 3)
  assert.ok(parts.every(({ from, to }) => to - from <= 17))
  assert.equal(parts.at(-1)?.to, 90)
})

test('goes back to the best rest when none comes later', () => {
  const [first] = partsOf(film([60, 2], [0, 0.75], [60, 40]))
  assert.equal(first?.to, 2.5)
})

test('nobody signing is no part at all', () => assert.deepEqual(partsOf(film([0, 60])), []))
