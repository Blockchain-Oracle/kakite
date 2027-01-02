import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyHistory, freshTyping, LIMIT, mayStill, newDay, record, type Offer } from '../../src/now/offers.ts'

const app = (id: string): Offer => ({ kind: 'app', app: id })
const first = () => emptyHistory('one')
const typing = { kind: 'typing' } as const
test('learning an app or silencing it does not silence a different one', () => {
  const gmail = app('gmail'),
    notes = app('notes')
  for (const action of ['shown', 'used', 'never'] as const) {
    const known = newDay(record(first(), gmail, action), 'two')
    assert.equal(mayStill(known, gmail), false)
    assert.equal(mayStill(known, notes), true)
    assert.equal(mayStill(record(known, gmail, 'resume'), gmail), true)
  }
})
test('all hints share one daily budget, and each kind can be switched off and learned again', () => {
  const seen = [typing, app('gmail'), app('slack')].reduce((past, event) => record(past, event, 'shown'), first())
  assert.equal(seen.shown, LIMIT.perDay)
  for (const one of [typing, app('notes')]) assert.equal(mayStill(seen, one), false)
  assert.equal(mayStill(newDay(seen, 'two'), typing), true)
  for (const [times, result] of [
    [LIMIT.learned, 'used'],
    [LIMIT.ignored, 'shown'],
  ] as const) {
    let past = first()
    for (let i = 0; i < times; ++i) past = record(past, typing, result)
    past = newDay(past, 'two')
    assert.equal(mayStill(past, typing), false)
    assert.equal(mayStill(record(past, typing, 'resume'), typing), true)
  }
})
test('a yes to a date, a letter or a form is never one too many: nobody learns to do that by themselves', () => {
  for (const kind of ['date', 'letter', 'form'] as const) {
    let past = first()
    for (let i = 0; i < LIMIT.learned * 2; ++i) past = newDay(record(past, { kind }, 'used'), `day ${i}`)
    assert.equal(mayStill(past, { kind }), true)
  }
})
test('the tip for what they’ve marked comes three times, or until they’ve done it once, and takes none of the day’s offers', () => {
  const marked = { kind: 'marked' } as const
  let past = first()
  for (let i = 0; i < 3; ++i) {
    assert.equal(mayStill(past, marked), true)
    past = record(past, marked, 'shown')
  }
  assert.equal(past.shown, 0)
  assert.equal(mayStill(newDay(past, 'two'), marked), false)
  assert.equal(mayStill(record(first(), marked, 'used'), marked), false)
  // Three offers today, and it still says how it goes.
  const full = [typing, app('gmail'), app('slack')].reduce((all, one) => record(all, one, 'shown'), first())
  assert.equal(mayStill(full, marked), true)
})
test('what they type is counted, and what they take out again is not', () => {
  const draft = freshTyping()
  assert.equal(draft.add(3), 3)
  assert.equal(draft.add(-9), 0)
  assert.equal(draft.add(2), 2)
  assert.equal(draft.seen, false)
  draft.mark()
  assert.equal(draft.seen, true)
})
