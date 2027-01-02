// One question to three people: who has answered, when it's told, and how long it lies there.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Awaits } from '../../src/inbox/awaits.ts'
import { answerTo, countOf, isNew, isToTell, lies, namesIn, roundsIn } from '../../src/inbox/round.ts'
import type { Message } from '../../src/inbox/thread.ts'

const WENT = Date.parse('2026-12-30T17:00:00Z'),
  MINUTE = 60_000,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR
const iso = (after: number) => new Date(WENT + after).toISOString(),
  to = (name: string, awaits: Partial<Awaits> = {}, more: object = {}) => ({
    id: name,
    group: 'g',
    to: [{ name }],
    words: 'Which evening can you come?',
    stands: 'sent' as const,
    madeAt: iso(-MINUTE),
    stoodAt: iso(0),
    awaits: { at: 'slack', thread: name, many: true as const, ...awaits },
    ...more,
  })
const round = (...all: Partial<Awaits>[]) => roundsIn(all.map((its, i) => to(`${i}`, its)))[0]!
const said = (id: string, after: number, isMine?: true): Message => ({
    id,
    by: { name: 'Sam' },
    at: iso(after),
    words: id,
    ...(isMine && { isMine }),
  }),
  ids = (...all: Message[]) => answerTo(all, WENT).map(({ id }) => id)

test('everybody it went to is one round', () => {
  const [all, ...more] = roundsIn([to('Daniel'), to('Maya', { came: iso(HOUR) }), to('Sam')])
  assert.equal(more.length, 0)
  assert.deepEqual([namesIn(all!), countOf(all!)], [['Daniel', 'Maya', 'Sam'], '1 of 3'])
  // The newest card comes first everywhere, and they stand here as they were asked.
  const [turned] = roundsIn([to('Maya', {}, { madeAt: iso(0) }), to('Zoe')])
  assert.deepEqual(namesIn(turned!), ['Zoe', 'Maya'])
  // It never got to Sam. Nobody waits for Sam then.
  const [two] = roundsIn([to('Daniel'), to('Maya'), to('Sam', {}, { stands: 'not-sent' })])
  assert.equal(countOf(two!), '0 of 2')
  assert.deepEqual(roundsIn([to('Daniel'), to('Maya', {}, { stands: 'waiting' })]), [])
  assert.deepEqual(roundsIn([to('Daniel'), to('Maya', {}, { group: 'another' })]), [])
  assert.deepEqual(roundsIn([to('Daniel', { over: true }), to('Maya', { over: true })]), [])
})
test('it’s told once, when the last one has answered', () => {
  const came = iso(HOUR)
  assert.equal(isToTell(round({ came }, {})), false)
  assert.equal(isToTell(round({ came }, { came })), true)
  assert.equal(isToTell(round({ came, seen: true }, { came, seen: true })), false)
})
test('beside the notch only while something is new, and on Home as long as it lies', () => {
  const none = round({}, {}),
    some = round({ came: iso(3 * HOUR) }, {})
  assert.deepEqual(
    [5 * MINUTE, HOUR].map((after) => isNew(none, WENT + after)),
    [true, false],
  )
  assert.deepEqual(
    [3 * HOUR + MINUTE, 4 * HOUR].map((after) => isNew(some, WENT + after)),
    [true, false],
  )
  assert.equal(lies(some, WENT + 9 * DAY), true)
  const came = iso(DAY),
    done = round({ came, seen: true }, { came, seen: true })
  assert.deepEqual(
    [HOUR, 25 * HOUR].map((after) => lies(done, WENT + DAY + after)),
    [true, false],
  )
  assert.equal(isNew(done, WENT + DAY + MINUTE), false, 'they know')
})
test('their answer is what they said to it, until the next thing that’s from here', () => {
  assert.deepEqual(ids(said('before', -HOUR), said('asks', 0, true)), [])
  assert.deepEqual(
    ids(said('asks', 0, true), said('again', HOUR, true), said('sunday', 2 * HOUR), said('after six', 3 * HOUR)),
    ['sunday', 'after six'],
  )
  assert.deepEqual(ids(said('sunday', HOUR), said('great', 2 * HOUR, true), said('see you', 3 * HOUR)), ['sunday'])
})
