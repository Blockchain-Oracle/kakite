import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decide, emptyHistory, LIMIT, newDay, ORDER, record, type Offer } from '../src/offers.ts'

const on = { suggestions: true }
const app = (id: string): Offer => ({ kind: 'app', app: id })
const first = () => emptyHistory('one')
const typing = { kind: 'typing' } as const
test('an offer chooses one winner regardless of delivery order', () => {
  const events = ORDER.map((kind) => (kind === 'app' ? app('gmail') : { kind })).toReversed()
  for (const kind of ORDER) {
    assert.equal(decide(events, on, first())?.kind, kind)
    events.pop()
  }
  for (const kind of ['call', 'speech'] as const)
    assert.equal(decide([{ kind }], { suggestions: false }, first())?.kind, kind)
  const ordinary = [typing, app('gmail'), { kind: 'screen' }, { kind: 'finished' }] as const
  for (const gate of ['protected', 'busy', 'focused', 'quiet'])
    assert.equal(decide(ordinary, { ...on, [gate]: true }, first()), undefined)
  assert.equal(decide(ordinary, { suggestions: false }, first()), undefined)
  assert.equal(decide(ordinary, { ...on, writing: true }, first()), typing)
  assert.equal(decide([{ kind: 'speech' }, { kind: 'call' }], { ...on, quiet: true }, first())?.kind, 'call')
})
test('learning an app or silencing it does not silence a different one', () => {
  const gmail = app('gmail'),
    notes = app('notes')
  for (const action of ['shown', 'used', 'never'] as const) {
    const known = newDay(record(first(), gmail, action), 'two')
    assert.equal(decide([gmail], on, known), undefined)
    assert.equal(decide([gmail, notes], on, known), notes)
    assert.equal(decide([gmail], on, record(known, gmail, 'resume')), gmail)
  }
})
test('ordinary hints share the daily budget, with per-kind opt-outs and relearning', () => {
  const seen = [typing, app('gmail'), { kind: 'screen' } as const].reduce(
    (past, event) => record(past, event, 'shown'),
    first(),
  )
  assert.equal(seen.shown, LIMIT.perDay)
  assert.equal(decide([typing, app('notes')], on, seen), undefined)
  assert.equal(decide([typing], on, newDay(seen, 'two')), typing)
  for (const [times, result] of [
    [LIMIT.learned, 'used'],
    [LIMIT.ignored, 'shown'],
  ] as const) {
    let past = first()
    for (let i = 0; i < times; ++i) past = record(past, typing, result)
    past = newDay(past, 'two')
    assert.equal(decide([typing], on, past), undefined)
    assert.equal(decide([typing], on, record(past, typing, 'resume')), typing)
  }
})
