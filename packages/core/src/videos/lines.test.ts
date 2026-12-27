import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LINE_CHARS } from '../constants/videos.ts'
import { asSrt, asVtt, linesFrom, linesUnder, settle, split, takeOther, withDoubts } from './lines.ts'

const ids = () => {
  let next = 0
  return () => String(next++)
}

test('a long sentence is cut at the comma near its middle, and every piece fits', () => {
  const text = 'I went to the bank yesterday to open an account, but they asked me to come back on Monday with my passport.'
  const pieces = split(text)
  assert.equal(pieces[0], 'I went to the bank yesterday to open an account,')
  assert.ok(pieces.every((piece) => piece.length <= LINE_CHARS))
  assert.equal(pieces.join(' '), text)
})

test('one word longer than a line is left alone', () => assert.deepEqual(split('a'.repeat(100)), ['a'.repeat(100)]))

test('times count from the start of the film, and stay inside the part', () => {
  const lines = linesFrom([{ start: 0.3, end: 2.1, text: 'Hello.' }, { start: 3, end: 99, text: 'Bye.' }], 60, 66, ids())
  assert.deepEqual(lines.map(({ from, to }) => [from, to]), [[60.3, 62.1], [63, 66]])
})

test('a short line stays long enough to read, but never over the next one', () => {
  const [one, two] = settle([{ id: 'a', from: 1, to: 1.2, text: 'Yes.' }, { id: 'b', from: 1.8, to: 2, text: 'No.' }], 10)
  assert.equal(one?.to, 1.72)
  assert.equal(two?.to, 3)
})

test('caption files', () => {
  const lines = [{ id: 'a', from: 3661.5, to: 3663, text: 'Salt & <pepper>' }, { id: 'b', from: 3664, to: 3665, text: ' ' }]
  assert.equal(asSrt(lines), '1\n01:01:01,500 --> 01:01:03,000\nSalt & <pepper>\n')
  assert.equal(asVtt(lines), 'WEBVTT\n\n01:01:01.500 --> 01:01:03.000\nSalt &amp; &lt;pepper>\n')
})

test('a second reading is offered only where it means something else', () => {
  const mine = [{ id: 'a', from: 0, to: 3, text: 'Please start without me.' }, { id: 'b', from: 5, to: 7, text: "I'll be there." }]
  const heard = [{ id: '0', from: 0, to: 1.4, text: "I'm running late." }, { id: '1', from: 1.5, to: 3, text: 'Please start without me.' }, { id: '2', from: 5, to: 7, text: 'I will be there.' }]
  const [one, two] = withDoubts(mine, heard)
  assert.equal(one?.other?.text, "I'm running late. Please start without me.")
  assert.equal(two?.other, undefined)
  const taken = takeOther([one, two].filter((line) => line !== undefined), 'a')
  assert.deepEqual(taken.map(({ id, from, to, text }) => [id, from, to, text]), [['a', 0, 3, "I'm running late. Please start without me."], ['b', 5, 7, "I'll be there."]])
})

test('two lines heard as one are compared as one, and replaced as one', () => {
  const mine = [{ id: 'a', from: 0, to: 1.4, text: "I'm running late." }, { id: 'b', from: 1.5, to: 3, text: 'Please start.' }]
  assert.ok(withDoubts(mine, [{ id: '0', from: 0, to: 3, text: "I'm running late, please start." }]).every(({ other }) => !other))
  const [one] = withDoubts(mine, [{ id: '0', from: 0, to: 3, text: "I'm not running late, please wait." }])
  assert.deepEqual(one?.other?.ids, ['a', 'b'])
})

test('nobody corrects words they wrote themselves', () => {
  const [line] = withDoubts([{ id: 'a', from: 0, to: 2, text: 'Hi Sam.', isTheirs: true }], [{ id: '0', from: 0, to: 2, text: 'Bye.' }])
  assert.equal(line?.other, undefined)
})

test('a signed sentence stands under its own film at the times it was signed, and a changed one in the same place', () => {
  const signed = { text: 'I can’t come. Is Friday good?', segments: [{ start: 0.8, end: 2, text: 'I can’t come.' }, { start: 2.4, end: 4, text: 'Is Friday good?' }] }
  assert.deepEqual(linesUnder(signed, signed.text, 5).map(({ from, text }) => [from, text]), [[0.8, 'I can’t come.'], [2.4, 'Is Friday good?']])
  const [changed, ...more] = linesUnder(signed, 'I can’t come. Is Thursday good?', 5)
  assert.deepEqual([changed?.from, changed?.text, more.length], [0.8, 'I can’t come. Is Thursday good?', 0])
  assert.ok((changed?.to ?? 0) >= 4)
  assert.equal(linesUnder({ text: '', segments: [] }, 'Hello.', 3)[0]?.from, 0)
})
