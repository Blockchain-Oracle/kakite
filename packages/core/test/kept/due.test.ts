// A timer, an alarm and a reminder, once they're kept. Rules 53 to 56. The clock is handed in.
import assert from 'node:assert/strict'
import test from 'node:test'
import { madeBy } from '../../src/deeds/index.ts'
import { againIn, asOver, dueAt, heldOrOn, isDue, leftOf } from '../../src/kept/due.ts'

const now = Date.parse('2026-12-31T15:00:00Z'),
  at = { now, zone: 'Europe/Lisbon' },
  MINUTE = 60_000
const timer = madeBy('timer', { seconds: 180, name: 'pasta' }, at)!,
  alarm = madeBy('alarm', { at: '2026-12-31T16:00:00Z' }, at)!,
  reminder = madeBy('reminder', { what: 'Call Mum', at: '2026-12-31T17:00:00Z' }, at)!

test('each of them is due at its moment, and not a second before', () => {
  for (const [one, ms] of [
    [timer, 3 * MINUTE],
    [alarm, 60 * MINUTE],
    [reminder, 120 * MINUTE],
  ] as const) {
    assert.equal(leftOf(one, now), ms)
    assert.equal(isDue(one, now + ms - 1), false)
    assert.equal(isDue(one, now + ms), true)
  }
})
test('a timer that’s held stands still, and goes on with what was left', () => {
  const held = heldOrOn(timer, now + MINUTE)
  assert.equal(dueAt(held), undefined)
  assert.equal(leftOf(held, now + 90 * MINUTE), 2 * MINUTE)
  assert.equal(dueAt(heldOrOn(held, now + 90 * MINUTE)), now + 92 * MINUTE)
  assert.equal(heldOrOn(alarm, now), alarm)
})
test('in ten minutes it comes again, and an alarm is still an alarm', () => {
  for (const one of [timer, alarm, reminder]) {
    const again = againIn(one, 10 * MINUTE, now)
    assert.equal(again.kind, one.kind)
    assert.equal(again.words, one.words)
    assert.equal(dueAt(again), now + 10 * MINUTE)
  }
})
test('a reminder that’s done is kept, and never comes again. The others go', () => {
  const done = asOver(reminder)
  assert.equal(done.gone, false)
  assert.equal(isDue(done, now + 500 * MINUTE), false)
  assert.equal(asOver(timer).gone, true)
  assert.equal(asOver(alarm).gone, true)
})
