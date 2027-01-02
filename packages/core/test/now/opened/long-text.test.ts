import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Piece } from '../../../src/asking/seeing.ts'
import { longTextIn } from '../../../src/now/opened/long-text.ts'
import { messagesIn } from '../../../src/now/opened/written.ts'
import { a, ARTICLE, DISCORD, GMAIL, HERE, RENT, text, unseen } from './windows.ts'

const find = (pieces: readonly Piece[], more: { title?: string; isCut?: boolean } = {}) =>
  longTextIn(messagesIn(pieces, HERE), { pieces, ...more })
test('a long letter: its own title, and all of it from the greeting to the name', () => {
  const its = find(RENT)
  assert.equal(its?.title, 'The rent for your garage')
  assert.deepEqual(its?.spots, [{ piece: 4 }])
  assert.match(its!.words, /^Dear tenant,\n\nSince you moved in/)
  assert.match(its!.words, /Kind regards,\n\nPetra Hartmann$/)
  // Whoever signs it marks each sentence where it stands, so every paragraph has to be found again.
  assert.equal(its!.reads.map(({ words }) => words).join('\n\n'), its!.words)
})
test('an article, without the headlines under it', () => {
  const its = find(ARTICLE)
  assert.equal(its?.title, 'Why the last bus goes earlier now')
  assert.match(its!.words, /^Since the beginning.*taxes for\.”$/s)
})
const row = (i: number) => [
  a('link', `Result ${i}`),
  text('A few words about what is on that page, and then some more of them.'),
]
test('a short mail, a chat and a list aren’t long', () => {
  assert.equal(find(GMAIL), undefined)
  assert.equal(find(DISCORD), undefined)
  assert.equal(find(Array.from({ length: 30 }, (_, i) => row(i)).flat()), undefined)
})
test('without a heading the window says what it is', () => {
  const body = RENT.filter(({ is }) => is === undefined)
  assert.equal(
    find(body, { title: 'The rent for your garage - someone@example.com - Gmail' })?.title,
    'The rent for your garage',
  )
  assert.equal(find(body), undefined)
})
test('28: one with a password or a code in it is never offered', () => {
  assert.equal(
    find([
      ...RENT.slice(0, 16),
      text('The password for the gate is sunflower, please keep it to yourself.'),
      ...RENT.slice(16),
    ]),
    undefined,
  )
})
test('it has to be there, all of it', () => {
  assert.equal(find(RENT.map(({ words }) => unseen(words))), undefined)
  assert.equal(find(RENT.slice(0, 16), { isCut: true }), undefined)
})
