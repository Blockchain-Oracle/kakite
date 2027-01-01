// Something was changed in its app since Kakite put it there (rule 50: taking it back takes back only that).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asksAnyway, bothOf, isOther, type Version } from '../../src/kept/changed-since.ts'

const DINNER: Version = { name: 'Dinner', at: '2027-01-02T19:00:00', until: '2027-01-02T20:00:00' },
  NOW = new Date('2027-01-01T18:00:00'),
  says = (is: Version, was = DINNER) => bothOf({ was, is, isNew: true }, NOW).map((one) => one.says)

const time = (at: string) => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

test('only what somebody would see is a change', () => {
  assert.equal(isOther(DINNER, { ...DINNER }), false)
  assert.equal(isOther(DINNER, { ...DINNER, at: new Date(DINNER.at!).toISOString() }), false, 'the same moment')
  assert.equal(isOther({ ...DINNER, who: ['a@x', 'b@x'] }, { ...DINNER, who: ['b@x', 'a@x'] }), false)
  assert.equal(isOther({ ...DINNER, editor: 'one' }, DINNER), false, 'it doesn’t say who wrote in it')
  for (const is of [
    { ...DINNER, at: '2027-01-02T20:00:00' },
    { ...DINNER, until: '2027-01-02T21:00:00' },
    { ...DINNER, where: 'Harbor Street' },
    { ...DINNER, who: ['daniel@example.com'] },
    { ...DINNER, name: 'Dinner at ours' },
    { ...DINNER, isDone: true },
  ])
    assert.equal(isOther(DINNER, is), true)
  assert.equal(isOther({ name: 'List', editor: 'kakite' }, { name: 'List', editor: 'maya' }), true)
})

test('both stand there with what’s different, and nothing else', () => {
  const seven = time('2027-01-02T19:00:00'),
    eight = time('2027-01-02T20:00:00'),
    nine = time('2027-01-02T21:00:00')
  assert.deepEqual(says({ ...DINNER, at: '2027-01-02T20:00:00', until: '2027-01-02T21:00:00' }), [
    `Dinner, ${seven}`,
    `Dinner, ${eight}`,
  ])
  assert.deepEqual(says({ ...DINNER, until: '2027-01-02T21:00:00' }), [
    `Dinner, ${seven} to ${eight}`,
    `Dinner, ${seven} to ${nine}`,
  ])
  assert.deepEqual(says({ ...DINNER, where: 'Harbor Street', who: ['daniel@example.com'] }), [
    `Dinner, ${seven}`,
    `Dinner, ${seven}, Harbor Street, with daniel@example.com`,
  ])
  assert.deepEqual(says({ name: 'Milk', isDone: true }, { name: 'Milk' }), ['Milk', 'Milk, done'])
  assert.match(says({ ...DINNER, at: '2027-01-03T19:00:00', until: '2027-01-03T20:00:00' })[1]!, /^Dinner, Sunday, /)
  const [was, is] = bothOf(
    { was: DINNER, is: DINNER, isNew: true, changedAt: new Date('2027-01-01T16:10:00').toISOString() },
    NOW,
  )
  assert.deepEqual([was.small, is.small], ['The way I put it in', `Changed today at ${time('2027-01-01T16:10:00')}`])
  assert.equal(asksAnyway({ isNew: false }), 'It was changed since. Put it back anyway?')
})
