// Which button opens the place for an answer. The windows are made up after real ones: Gmail, Apple's Mail, a page with comments, a chat.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Piece } from '../../src/asking/seeing.ts'
import { replyOf } from '../../src/deeds/open-reply.ts'

const GMAIL = { app: 'Google Chrome', title: 'Lunch on Friday - kemi@example.com - Gmail' },
  letter = (...more: Piece[]): Piece[] => [
    { words: 'Search mail', is: 'search box', now: '', at: [200, 10, 400, 30] },
    { words: 'Lunch on Friday', is: 'heading', at: [300, 90, 300, 30] },
    { words: 'Reply', is: 'button', at: [900, 130, 30, 30] },
    { words: 'Lunch on Friday? Does one o’clock work?', at: [300, 180, 400, 20] },
    ...more,
  ],
  ENDS: Piece[] = [
    { words: 'Reply', is: 'link', at: [300, 400, 80, 36] },
    { words: 'Reply all', is: 'link', at: [390, 400, 100, 36] },
    { words: 'Forward', is: 'link', at: [500, 400, 90, 36] },
  ]

test('in a mailbox it’s the last one, because that one answers the last message', () => {
  assert.equal(replyOf(letter(...ENDS), { ...GMAIL, isAll: false }), 4)
  assert.equal(replyOf(letter(...ENDS), { ...GMAIL, isAll: true }), 5)
  assert.equal(replyOf(letter(), { ...GMAIL, isAll: false }), 2)
  // Only to one of them is another thing than to all, so nobody else gets it by mistake.
  assert.equal(replyOf(letter(), { ...GMAIL, isAll: true }), undefined)
  assert.equal(
    replyOf([{ words: 'Reply to all (⇧⌘R)', is: 'button', at: [500, 20, 30, 30] }], { app: 'Mail', isAll: true }),
    0,
  )
})
test('two beside each other belong to two messages, so nobody presses either', () => {
  const two: Piece[] = [
    { words: 'Reply', is: 'button', at: [300, 400, 80, 36] },
    { words: 'Reply', is: 'button', at: [700, 400, 80, 36] },
  ]
  assert.equal(replyOf(two, { ...GMAIL, isAll: false }), undefined)
})
test('under a post with many comments nobody knows which one', () => {
  const comments: Piece[] = [
    { words: 'Reply', is: 'button', at: [300, 200, 60, 20] },
    { words: 'Reply', is: 'button', at: [300, 300, 60, 20] },
  ]
  assert.equal(replyOf(comments, { app: 'Google Chrome', title: 'A new park | Forum', isAll: false }), undefined)
  assert.equal(replyOf(comments.slice(1), { app: 'Google Chrome', title: 'A new park', isAll: false }), 0)
})
test('beside a box, “Reply” sends what’s in it', () => {
  const post: Piece[] = [
    { words: 'Post your reply', is: 'box', now: '', at: [300, 300, 400, 40] },
    { words: 'Reply', is: 'button', at: [720, 300, 70, 36] },
  ]
  assert.equal(replyOf(post, { app: 'Safari', title: 'Ada on X', isAll: false }), undefined)
})
test('“Reply in thread” and a sentence with the word in it are something else', () => {
  const chat: Piece[] = [
    { words: 'Reply in thread', is: 'button', at: [300, 300, 30, 30] },
    { words: 'Reply', at: [300, 340, 30, 30] },
  ]
  assert.equal(replyOf(chat, { app: 'Slack', isAll: false }), undefined)
})
