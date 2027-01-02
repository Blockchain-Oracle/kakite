// Rule 42: the other side never disappears while you answer. Rule 41: one talk, drawn in three sizes.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spaceOnPage, whoStandsWhere } from '../../src/talk/who-stands-where.ts'

const PAGE = { width: 900, height: 420, housing: 34 }

test('42: you answer, and whoever signs to you stands there just as large', () => {
  for (const size of ['page', 'small'] as const) {
    const listens = whoStandsWhere(size, PAGE, { hasSigner: true, camera: true, isYours: false }),
      answers = whoStandsWhere(size, PAGE, { hasSigner: true, camera: true, isYours: true })
    assert.ok(listens.picture)
    assert.deepEqual(answers.picture, listens.picture)
    assert.deepEqual(answers.words, listens.words)
    assert.ok(answers.you! > listens.you!)
  }
})
test('38: you only listen, so you aren’t in it', () => {
  const its = whoStandsWhere('page', PAGE, { hasSigner: true, camera: false, isYours: false })
  assert.ok(its.picture)
  assert.equal(its.you, undefined)
})
test('nobody signs and your camera is off: the words have all of it, and it’s narrower over other apps', () => {
  const off = { hasSigner: false, camera: false, isYours: false }
  for (const size of ['page', 'small'] as const) assert.equal(whoStandsWhere(size, PAGE, off).picture, undefined, size)
  assert.ok(whoStandsWhere('small', PAGE, off).width < whoStandsWhere('small', PAGE, { ...off, hasSigner: true }).width)
})
test('it never takes more than there is', () => {
  for (const width of [390, 700, 1400]) {
    const its = whoStandsWhere('page', { ...PAGE, width }, { hasSigner: true, camera: true, isYours: false })
    assert.ok(its.width <= width)
    assert.ok(its.picture!.width < its.width)
  }
})
test('nobody signs, and your camera is on: you have the large picture, and nobody is in the corner', () => {
  const its = whoStandsWhere('page', PAGE, { hasSigner: false, camera: true, isYours: false })
  assert.equal(its.picture?.who, 'you')
  assert.equal(its.you, undefined)
})
test('on a phone the words stand under the picture, with all of the width', () => {
  const its = whoStandsWhere(
    'page',
    { width: 390, height: 520, housing: 0 },
    { hasSigner: true, camera: true, isYours: false },
  )
  assert.equal(its.isTall, true)
  assert.ok(390 - its.words.from - its.words.to > 300)
})
test('on the page it ends before the page does, and leaves it its lower half', () => {
  const page = { left: 300, right: 1300, top: 60, height: 760 },
    its = spaceOnPage(page, 720, false)
  assert.ok(720 - its.width / 2 >= page.left)
  assert.ok(720 + its.width / 2 <= page.right)
  assert.ok(its.height < page.top + page.height / 2)
  assert.equal(its.height - spaceOnPage(page, 720, true).height, 40)
})
