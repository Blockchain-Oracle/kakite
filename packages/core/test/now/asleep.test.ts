// Rule 84: the computer locks or sleeps while people talk. A web page isn't told, so its clocks say it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SLEPT, sleptFrom, type Beat } from '../../src/now/asleep.ts'

const LAST: Beat = { wall: 1_000_000, page: 50_000 }
const after = (wall: number, page: number): Beat => ({ wall: LAST.wall + wall, page: LAST.page + page })

test('84: ten minutes went by, and the page knows of two seconds', () => {
  assert.equal(sleptFrom(LAST, after(10 * 60_000, 2_000)), LAST.wall)
})
test('84: where both clocks went on, it’s a beat that came far too late', () => {
  assert.equal(sleptFrom(LAST, after(10 * 60_000, 10 * 60_000)), LAST.wall)
})
test('84: a tab nobody looks at is only slow, and it goes on listening', () => {
  assert.equal(sleptFrom(LAST, after(60_000, 60_000)), undefined)
  assert.equal(sleptFrom(LAST, after(4 * 60_000, 4 * 60_000), LAST.page + 3 * 60_000), undefined)
})
test('84: nothing happened', () => {
  assert.equal(sleptFrom(LAST, after(SLEPT.looksEveryMs, SLEPT.looksEveryMs)), undefined)
  // The computer set its clock right.
  assert.equal(sleptFrom(LAST, after(SLEPT.looksEveryMs + 5_000, SLEPT.looksEveryMs)), undefined)
  assert.equal(sleptFrom(LAST, after(-60_000, SLEPT.looksEveryMs)), undefined)
})
