import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Piece } from '../../../src/asking/seeing.ts'
import { messagesIn, stampIn } from '../../../src/now/opened/written.ts'
import { HERE, GMAIL, DISCORD, WHATSAPP, ARTICLE } from './windows.ts'

const at = (iso: string) => Date.parse(iso)
test('when it was written, as apps say it', () => {
  const all: [string, string | undefined][] = [
    ['Mon, Dec 28, 7:20 PM (2 days ago)', '2026-12-28T18:20:00Z'],
    ['28 December 2026 at 19:20', '2026-12-28T18:20:00Z'],
    ['28 Dec, 19:20', '2026-12-28T18:20:00Z'],
    ['Today at 4:02 PM', '2026-12-30T15:02:00Z'],
    ['Yesterday, 21:40', '2026-12-29T20:40:00Z'],
    ['16:55', '2026-12-30T15:55:00Z'],
    ['3 minutes ago', '2026-12-30T17:45:00Z'],
    // Nobody has written anything later than now: that's the calendar, or the time of a train.
    ['23:10', undefined],
    ['9 January at 19:00', undefined],
    ['9 November at 19:00', '2026-11-09T18:00:00Z'],
    ['Dinner at mine on Saturday at 7?', undefined],
    ['12.50', undefined],
    ['3 of 1,204', undefined],
  ]
  for (const [words, is] of all) assert.equal(stampIn(words, HERE)?.at, is && at(is), words)
  assert.deepEqual(stampIn('December 30, 2026', HERE), { day: '2026-12-30' })
  assert.deepEqual(stampIn('TUESDAY', HERE), { day: '2026-12-29' })
  // That day is still to come, so it's what somebody writes about.
  assert.equal(stampIn('Saturday 9 January', HERE), undefined)
})

const told = (pieces: readonly Piece[]) =>
  messagesIn(pieces, HERE).map(({ by, at: when, about, parts }) => [
    by,
    when ? new Date(when).toISOString().slice(0, 16) : undefined,
    about?.words,
    parts.at(-1)?.words,
  ])
test('a mail: the name over it isn’t what it’s about', () => {
  assert.deepEqual(told(GMAIL).at(-1), ['Daniel Weber', '2026-12-28T18:20', 'Dinner on Saturday', 'Daniel'])
})
test('a chat: each with its own name and time', () => {
  const all = told(DISCORD)
  assert.deepEqual(all.at(-1), [undefined, '2026-12-30T15:03', 'Daniel', 'Dinner at mine on Saturday at 7?'])
  assert.deepEqual(all.at(-2), ['Daniel', '2026-12-30T15:02', 'Daniel', 'Yes! That was fun.'])
  assert.ok(all.some(([by]) => by === 'Maya Okafor'))
})
test('a chat with the time under the words: the day is right', () => {
  const all = told(WHATSAPP)
  assert.equal(all.at(-1)![1]!.slice(0, 10), '2026-12-30')
  assert.equal(all.at(-1)![3], 'Dinner at mine on Saturday at 7?')
})
test('an article is one message, and nobody wrote it', () => {
  const all = messagesIn(ARTICLE, HERE)
  assert.equal(all.at(-1)!.about?.words, 'Why the last bus goes earlier now')
})
