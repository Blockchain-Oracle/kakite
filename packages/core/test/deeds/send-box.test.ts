// Which button sends what's in the box. The windows are made up after real ones: a chat, an email, a page with comments.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Piece } from '../../src/asking/seeing.ts'
import { isNothingThere, rowOf, sendOf, sendsIt } from '../../src/deeds/send-box.ts'

const LATE = 'I’ll be late.'
const chat = (now: string, more: Piece[] = []): Piece[] => [
  { words: 'Search', is: 'search box', now: '', at: [10, 50, 280, 30] },
  { words: 'Dad', at: [20, 100, 200, 20] },
  { words: 'Mom', at: [20, 160, 200, 20] },
  { words: 'Dad', is: 'heading', at: [320, 20, 80, 20] },
  { words: 'Voice call', is: 'button', at: [700, 20, 30, 30] },
  { words: 'When do you come?', at: [320, 300, 200, 20] },
  { words: 'Attach', is: 'button', at: [310, 560, 30, 30] },
  { words: 'Type a message', is: 'box', now, at: [350, 560, 400, 30] },
  { words: 'Send', is: 'button', at: [760, 560, 30, 30] },
  ...more,
]
const sends = (pieces: Piece[], title?: string, ours?: string) => {
  const its = sendOf(pieces, title, ours)
  return its && { button: pieces[its.button]!.words, names: its.names.map((at) => pieces[at]!.words), words: its.words }
}

test('a chat: the button beside the box, and the name on top of it', () => {
  assert.deepEqual(sends(chat(LATE), 'WhatsApp'), { button: 'Send', names: ['Dad'], words: LATE })
  // With nothing in the box there's nothing to send.
  assert.equal(sendOf(chat('')), undefined)
  assert.equal(sendOf(chat('  ')), undefined)
})
test('an email: the long text, not the subject, and a button that says its keys too', () => {
  const mail: Piece[] = [
    { words: 'Search mail', is: 'search box', now: 'maya', at: [200, 10, 400, 30] },
    { words: 'To', is: 'box', now: '', at: [600, 200, 300, 20] },
    { words: 'Subject', is: 'box', now: 'Tonight', at: [600, 230, 300, 20] },
    { words: 'Message Body', is: 'box', now: LATE, at: [600, 260, 300, 200] },
    { words: 'Send \u202a(⌘Enter)\u202c', is: 'button', at: [600, 470, 60, 30] },
    { words: 'More send options', is: 'button', at: [660, 470, 20, 30] },
  ]
  assert.equal(sends(mail, 'Inbox - Gmail', LATE)?.button, 'Send \u202a(⌘Enter)\u202c')
  // They wrote both themselves, so which one is meant is nothing a rule can know.
  assert.equal(sendOf(mail, 'Inbox - Gmail'), undefined)
  // They wrote on after Kakite did.
  assert.equal(sends(mail, 'Inbox - Gmail', 'I’ll be')?.words, LATE)
})
const page = (at: Piece['at'] & {}): Piece[] => [
  { words: 'Add a comment', is: 'box', now: 'Lovely!', at: [100, 400, 400, 40] },
  { words: 'Reply', is: 'button', at },
]
test('a page with comments: “Reply” only counts right beside the box', () => {
  assert.equal(sends(page([520, 405, 60, 30]))?.button, 'Reply')
  assert.equal(sendOf(page([100, 900, 60, 30])), undefined)
})
test('two boxes with a button each: silent, unless Kakite knows which one it wrote in', () => {
  const two: Piece[] = [
    { words: 'Message', is: 'box', now: LATE, at: [0, 100, 300, 30] },
    { words: 'Send', is: 'button', at: [310, 100, 40, 30] },
    { words: 'Message', is: 'box', now: 'Hello', at: [400, 100, 300, 30] },
    { words: 'Send', is: 'button', at: [710, 100, 40, 30] },
  ]
  assert.equal(sendOf(two), undefined)
  assert.equal(sendOf(two, '', LATE)?.button, 1)
  assert.equal(sendOf(two, '', 'Hello')?.button, 3)
})
test('what’s called nearly the same does something else', () => {
  for (const name of ['Send', 'Send now', 'Send message', 'SEND', 'Send (⏎)']) assert.ok(sendsIt(name), name)
  for (const name of [
    'Send money',
    'Send later',
    'Schedule send',
    'Send a file',
    'Sent',
    'Resend',
    'Send feedback',
    '',
  ])
    assert.ok(!sendsIt(name), name)
})
test('back to the right chat: only when there’s one of that name', () => {
  const open: Piece[] = [
    { words: 'Dad', at: [20, 100, 200, 20] },
    { words: 'Mom', at: [20, 160, 200, 20] },
    { words: 'Mom', is: 'heading', at: [320, 20, 80, 20] },
  ]
  assert.equal(rowOf(open, 'Dad'), 0)
  assert.equal(rowOf(open, 'Maya'), undefined)
  assert.equal(rowOf([...open, { words: 'Dad', at: [20, 220, 200, 20] }], 'Dad'), undefined)
})
test('nothing there to send: only when no button waits for it either', () => {
  const withoutSend = (now: string) => chat(now).filter(({ words }) => words !== 'Send')
  assert.ok(isNothingThere(withoutSend('')))
  assert.ok(!isNothingThere(withoutSend(LATE)))
  // A photo without words still has its button.
  assert.ok(!isNothingThere(chat('')))
  // A page without a box says nothing about it.
  assert.ok(!isNothingThere([{ words: 'Dad', is: 'heading' }]))
})
