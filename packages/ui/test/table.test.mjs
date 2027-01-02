import assert from 'node:assert/strict'
import test from 'node:test'
import { noTable, seatsOf } from '../src/engine/table.ts'

const they = (voice, at) => ({ by: 'them', voice, at, words: 'Hello.' }),
  PEOPLE = [{ id: 1, name: 'Daniel' }, { id: 2 }, { id: 3, name: 'Maya' }],
  sits = (table, lines = []) =>
    seatsOf({ ...noTable({}), ...table }, { people: PEOPLE, lines }).map(({ id, isGone }) => [id, Boolean(isGone)])

test('who left keeps their place, and is back with the first thing they say', () => {
  const left = { gone: [{ who: 2, at: 100 }] }
  assert.deepEqual(sits(left, [they(2, 50)]), [
    [1, false],
    [2, true],
    [3, false],
  ])
  assert.deepEqual(sits(left, [they(2, 50), they(3, 120)])[1], [2, true], 'somebody else talked')
  assert.deepEqual(sits(left, [they(2, 150)])[1], [2, false])
})
test('they sit the way you put them, by voice or by name, and the others stay behind them', () => {
  assert.deepEqual(
    sits({ order: ['Maya', 1] }).map(([id]) => id),
    [3, 1, 2],
  )
})
