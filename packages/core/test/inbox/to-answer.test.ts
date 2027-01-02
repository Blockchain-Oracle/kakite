import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ToAnswer } from '../../src/asking/answers.ts'
import { MOST_TO_WRITE } from '../../src/asking/writing.ts'
import { canAnswer, toAnswer } from '../../src/inbox/to-answer.ts'
import type { Message, Thread } from '../../src/inbox/thread.ts'

const said = (name: string, words: string, more: Partial<Message> = {}): Message => ({
    id: words.slice(0, 20),
    by: { name },
    at: '2026-12-30T09:00:00Z',
    words,
    ...more,
  }),
  thread = (...all: Message[]): Thread => ({ id: 't', at: 'a', app: 'gmail', about: 'Lunch on Friday', said: all })

test('the whole conversation goes along, with who said what, and who the answer is to', () => {
  const its = toAnswer(
    thread(
      said('Maya Cole', 'Hi!'),
      said('Kemi', 'Hello Maya', { isMine: true }),
      said('Maya Cole', 'Lunch on Friday? Does one o’clock work?'),
    ),
  )
  assert.equal(
    its.selected,
    'About: Lunch on Friday\n\nMaya Cole:\nHi!\n\nYou:\nHello Maya\n\nMaya Cole:\nLunch on Friday? Does one o’clock work?',
  )
  assert.equal(its.to, 'Maya Cole')
  assert.ok(ToAnswer.safeParse(its).success)
})
test('a code to sign in stays here', () => {
  const { selected } = toAnswer(thread(said('Maya', 'Your verification code is 482913. Can you come?')))
  assert.doesNotMatch(selected!, /482913/)
  assert.match(selected!, /Can you come\?/)
})
test('of a very long one, the last words are still in it', () => {
  const { selected } = toAnswer(
    thread(said('Maya', 'a'.repeat(MOST_TO_WRITE)), said('Maya', 'b'.repeat(4_000)), said('Maya', 'Does one work?')),
  )
  assert.ok(selected!.length <= MOST_TO_WRITE)
  assert.match(selected!, /Does one work\?$/)
  assert.match(selected!, /^About: Lunch/)
  assert.match(toAnswer(thread(said('Maya', 'a'.repeat(MOST_TO_WRITE + 5)))).selected!, /^About: Lunch/)
})
test('nothing is offered under their own letter, a machine’s, or an invitation', () => {
  assert.ok(canAnswer(thread(said('Maya', 'Lunch?'))))
  assert.ok(!canAnswer(thread(said('Kemi', 'Lunch?', { isMine: true }))))
  assert.ok(!canAnswer(thread(said('Fern', 'Your receipt', { isMachine: true }))))
  assert.ok(!canAnswer({ ...thread(said('Maya', 'Lunch?')), invites: {} as never }))
})
