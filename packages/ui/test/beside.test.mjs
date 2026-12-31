import assert from 'node:assert/strict'
import test from 'node:test'
import { besideOf, onItsWay, onTable, signedSoFar, slotsFor, wholeWords } from '../src/talk/beside.ts'

const them = (id, more = {}) => ({ by: 'them', id, at: 0, words: id, isDraft: false, unsure: [], ...more }),
  you = (id, more = {}) => ({ by: 'you', id, at: 0, words: id, is: 'said', upTo: 0, ...more }),
  ids = (all) => all.map((one) => (one.line ?? one).id)

test('the last thing they said stands beside the signer until something else comes', () => {
  const lines = [them('one'), them('two')]
  assert.deepEqual(ids(besideOf(lines, undefined)), ['two'])
  assert.deepEqual(ids(onTable(lines, besideOf(lines, undefined))), ['one'])
  assert.deepEqual(ids(besideOf([...lines, you('mine')], undefined)), [])
})

test('what is still being signed stays beside the hands, also when you have said something meanwhile', () => {
  const lines = [
    them('done', { signed: { from: 0, to: 1 } }),
    them('now', { signed: { from: 1, to: 3 } }),
    you('mine'),
    them('next', { signed: { from: 3, to: 4 } }),
  ]
  assert.deepEqual(ids(besideOf(lines, 2)), ['now', 'next'])
  assert.deepEqual(ids(onTable(lines, besideOf(lines, 2))), ['mine', 'done'])
})

test('no more than three stand there: the one being signed and the two newest', () => {
  const lines = ['a', 'b', 'c', 'd', 'e'].map((id, i) => them(id, { signed: { from: i, to: i + 1 } }))
  assert.deepEqual(ids(besideOf(lines, 0)), ['a', 'd', 'e'])
  assert.deepEqual(ids(onTable(lines, besideOf(lines, 0))), ['c', 'b'])
})

test('on the table lies only what somebody really heard', () => {
  const lines = [
    you('waits', { is: 'held' }),
    you('I need one more day', { isCut: true, upTo: 8 }),
    you('stopped at once', { isCut: true, upTo: 0 }),
    you('Bye.'),
  ]
  assert.deepEqual(
    onTable(lines, []).map(({ words }) => words),
    ['Bye.', 'I need one …'],
  )
  assert.equal(onItsWay(lines).id, 'waits')
  assert.equal(onItsWay([you('Bye.')]), undefined)
})

test('a word that was begun was heard', () => {
  assert.equal(wholeWords('one more day', 5), 'one more')
  assert.equal(wholeWords('one more day', 0), '')
  assert.equal(wholeWords('one more day', 40), 'one more day')
})

test('the line goes exactly as far as it has been signed', () => {
  const line = { signed: { from: 2, to: 4 } }
  assert.equal(signedSoFar(line, { phase: 'signing', at: 0, through: 0.9 }), 0)
  assert.equal(signedSoFar(line, { phase: 'signing', at: 2, through: 0.5 }), 0.25)
  assert.equal(signedSoFar(line, { phase: 'signing', at: 3, through: 0.5 }), 0.75)
  assert.equal(signedSoFar(line, { phase: 'signing', at: 4, through: 0.2 }), 1)
  assert.equal(signedSoFar(line, { phase: 'done', at: 3, through: 1 }), 1)
  assert.equal(signedSoFar(line, { phase: 'words', at: 3, through: 0.4 }), 0)
  assert.equal(signedSoFar({}, { phase: 'signing', at: 3, through: 0.4 }), 0)
})

test('they sit on both sides of whoever signs, and nobody falls off the table', () => {
  assert.deepEqual(slotsFor(1, 3), [-1])
  assert.deepEqual(slotsFor(4, 3), [-2, -1, 1, 2])
  assert.deepEqual(slotsFor(5, 3), [-2, -1, 1, 2, 3])
  assert.deepEqual(slotsFor(6, 1), [-1, 1, 2, 3, 4, 5])
  assert.deepEqual(slotsFor(2, -4), [-1, 1])
  assert.deepEqual(slotsFor(0, 3), [])
})
