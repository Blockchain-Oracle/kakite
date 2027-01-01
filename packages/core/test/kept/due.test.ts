// A timer, an alarm and a reminder, once they're kept. Rules 53 to 56. The clock is handed in.
import assert from 'node:assert/strict'
import test from 'node:test'
import { madeBy } from '../../src/deeds/index.ts'
import { againIn, asOver, dueAt, heldOrOn, isDue, leftOf, lengthOf, LIGHT, lightsAfter } from '../../src/kept/due.ts'
import { nothing, type Now } from '../../src/now/now.ts'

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
test('after five more minutes it’s those five that were over', () => {
  const again = againIn(timer, 5 * MINUTE, now)
  assert.equal(leftOf(again, now), (again.body as { long: number }).long)
})

/* Rules 55 and 56: the light is for a timer and an alarm, and never where somebody else would see it. */
const alone = { ...nothing(now), there: false, shared: false } satisfies Now
test('nobody can hear it, so a timer and an alarm light up the room. A reminder never does', () => {
  assert.equal(lightsAfter('timer', alone), LIGHT.away)
  assert.equal(lightsAfter('alarm', alone), LIGHT.away)
  assert.equal(lightsAfter('reminder', alone), undefined)
})
test('they’re at the computer: first only the card, and the light when they don’t react to it', () => {
  for (const near of [{ there: true }, { typing: true }, { hands: 'up' }] as const)
    assert.equal(lightsAfter('timer', { ...alone, ...near }), LIGHT.near)
})
test('there’s no light in a meeting, in a phone call, in a talk, or on a screen others see', () => {
  const call = { app: 'us.zoom.xos', name: 'zoom.us', plays: 1, call: { since: 1, hears: true } }
  for (const seen of [{ shared: true }, { sounds: [call] }, { talk: { id: 'theirs', with: 'here' } }])
    assert.equal(lightsAfter('alarm', { ...alone, ...seen } as unknown as Now), undefined)
})
test('a length is said the way people say it', () => {
  assert.equal(lengthOf(8 * MINUTE), '8 minutes')
  assert.equal(lengthOf(MINUTE), '1 minute')
  assert.equal(lengthOf(45_000), '45 seconds')
  assert.equal(lengthOf(90 * MINUTE), '1 hour and 30 minutes')
})

test('a clock that’s a little behind never shows more than the timer is long', () => {
  const long = 8 * 60_000,
    begins = Date.parse('2027-01-01T18:00:00.400Z'),
    one = {
      id: 'a',
      kind: 'timer',
      words: 'Pasta',
      body: { ends: new Date(begins + long).toISOString(), long },
    } as const
  assert.equal(leftOf(one as never, begins - 400), long)
  assert.equal(leftOf(one as never, begins + 600), long - 600)
})
