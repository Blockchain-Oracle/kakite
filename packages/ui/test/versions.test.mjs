import assert from 'node:assert/strict'
import test from 'node:test'
import { addVersion, turnTo, versionsOf } from '../src/data/versions.ts'

let made = 0
const note = (words) => ({ kind: 'note', id: `note-${++made}`, mark: 'a', saw: [], words, body: {}, gone: false }),
  names = (one) => versionsOf(one).all.map(({ name }) => name),
  there = (one) => versionsOf(one).all[versionsOf(one).at]

/** Each change takes the place of what stands there. */
const put = (one, ...changes) =>
  changes.reduce((was, [name, words]) => {
    const next = { ...was, words }
    addVersion(was, next, name)
    return next
  }, one)

test('yours stays the first one, and going back and forth changes nothing about the list', () => {
  const kinder = put(note('mine'), ['Shorter', 'short'], ['Kinder', 'kind'])
  assert.deepEqual(names(kinder), ['Yours', 'Shorter', 'Kinder'])
  const mine = turnTo(kinder, 0)
  assert.equal(mine.words, 'mine')
  assert.equal(turnTo(mine, 2).words, 'kind')
  assert.deepEqual(names(kinder), ['Yours', 'Shorter', 'Kinder'])
})

test('shorter twice is one version, and the newest', () => {
  const short = put(note('mine'), ['Shorter', 'short'], ['Kinder', 'kind'], ['Shorter', 'shorter still'])
  assert.deepEqual(names(short), ['Yours', 'Kinder', 'Shorter'])
  assert.equal(there(short).words, 'shorter still')
})

test('no more than yours and the last three stand beside each other', () => {
  const last = put(note('mine'), ['A', 'a'], ['B', 'b'], ['C', 'c'], ['D', 'd'])
  assert.deepEqual(names(last), ['Yours', 'B', 'C', 'D'])
  assert.equal(there(last).words, 'd')
})

test('a word they put right themselves meanwhile belongs to the version that stood there', () => {
  const short = put(note('mine'), ['Shorter', 'short']),
    kind = put({ ...short, words: 'short, by hand' }, ['Kinder', 'kind'])
  assert.equal(turnTo(kind, 1).words, 'short, by hand')
  assert.equal(turnTo(kind, 0).words, 'mine')
})

test('there is nothing to turn to where it stands already, or where nothing changed', () => {
  const short = put(note('mine'), ['Shorter', 'short'])
  assert.equal(turnTo(short, 1), undefined)
  assert.equal(turnTo(short, -1), undefined)
  assert.equal(turnTo(note('alone'), 0), undefined)
})
