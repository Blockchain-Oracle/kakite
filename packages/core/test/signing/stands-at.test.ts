import assert from 'node:assert/strict'
import { test } from 'node:test'
import { highOnPaper, standsAt, wideFor, WORDS_HIGH } from '../../src/signing/stands-at.ts'

const room = [1440, 900] as const,
  usual = { room, isBig: false, hasWords: false },
  right = ({ left, width }: { left: number; width: number }) => left + width

test('they stand right of the words, when there is room', () => {
  const at = standsAt({ ...usual, words: [100, 100, 500, 400] })
  assert.equal(at.left, 614)
  assert.ok(at.width > 390 && at.width < 400)
})
test('otherwise left of them', () => {
  const at = standsAt({ ...usual, words: [700, 100, 700, 700] })
  assert.ok(right(at) <= 700, `${right(at)}`)
  assert.ok(at.left > 200)
})
test('words that end high above them may be anywhere', () => {
  const at = standsAt({ ...usual, words: [10, 40, 1420, 300] })
  assert.equal(Math.round(right(at)), 1430)
})
test('with words under them they are higher, so the same words are in the way', () => {
  const words = [10, 40, 1420, 480] as const
  assert.ok(standsAt({ ...usual, words: [...words] }).width > 320)
  const at = standsAt({ ...usual, hasWords: true, words: [...words] })
  assert.equal(at.width, 250)
  assert.ok(WORDS_HIGH > 0)
})
test('without any room beside them they get smaller, and never stand on the words', () => {
  const at = standsAt({ ...usual, words: [200, 0, 940, 890] })
  assert.ok(at.width < 320)
  assert.ok(at.left >= 1140, `${at.left}`)
})
test('where they were dragged to counts, as long as nothing is there', () => {
  assert.equal(standsAt({ ...usual, put: 30, words: [700, 100, 300, 700] }).left, 30)
  assert.notEqual(standsAt({ ...usual, put: 720, words: [700, 100, 300, 700] }).left, 720)
})
test('about nothing on the screen they stand at the side that was chosen', () => {
  assert.equal(Math.round(right(standsAt(usual))), 1400)
  assert.equal(standsAt({ ...usual, side: 'left' }).left, 40)
})
test('bigger is bigger, and never wider than the screen', () => {
  assert.ok(standsAt({ ...usual, isBig: true }).width > standsAt(usual).width * 1.3)
  const phone = standsAt({ room: [390, 780], isBig: true, hasWords: false })
  assert.ok(phone.left >= 0 && right(phone) <= 390)
})
test('on the paper', () => {
  assert.equal(highOnPaper([1440, 900], false), 324)
  assert.equal(highOnPaper([1440, 400], false), 170)
  assert.ok(highOnPaper([1440, 900], true) > 400)
  // On a phone more than half of it is left for the words, and for what stands at the lower edge.
  assert.ok(highOnPaper([390, 780], false) + WORDS_HIGH < 780 * 0.42)
  assert.equal(wideFor(320), 392)
})
