import assert from 'node:assert/strict'
import { test } from 'node:test'
import { careful, isSecret, type ToPress } from '@kakite/core/pressing'
import { checked } from '../src/pressing.ts'

const PIECES = [{ is: 'search box', words: 'Search', now: '' }, { words: 'Dad' }, { is: 'heading', words: 'Dad' }, { is: 'box', words: 'Type a message', now: '' }, { is: 'button', words: 'Done' }, { is: 'button', words: '➤' }, { is: 'link', words: 'Unsubscribe' }, { is: 'link', words: 'How to delete a chat for everybody' }]
const asked = (isIn: number[] = [], pieces = PIECES): ToPress => ({ task: { goal: 'Tell Dad I’m late', find: ['Dad'], writes: [{ what: 'the message', words: 'I’m late' }], others: true }, app: 'Chats', sees: { width: 100, height: 100, pieces: pieces.map((one) => ({ at: [0, 0, 10, 10], ...one })) }, before: [], isIn }) as ToPress
const withText = (now: string) => PIECES.map((one) => (one.is === 'box' ? { ...one, now } : one))
const NOTHING = { piece: -1, text: -1, pieces: [], risk: 'safe' as const, to: -1, words: '', why: '' }
const risk = (it: ReturnType<typeof checked>) => ('risk' in it ? it.risk : it.does)
const press = (piece: number, now: string, more: Partial<ToPress> = {}) => risk(checked({ ...asked([], withText(now)), ...more }, { ...NOTHING, does: 'press', piece }))

test('once words for others are in, no press is safe, whatever it’s called and whatever the brain says', () => {
  assert.equal(risk(checked(asked(), { ...NOTHING, does: 'press', piece: 1 })), 'safe')
  for (const piece of [1, 4, 5, 6, 7]) assert.equal(risk(checked(asked([0]), { ...NOTHING, does: 'press', piece })), 'waits')
  assert.equal(risk(checked(asked([0]), { ...NOTHING, does: 'enter', piece: 0 })), 'waits')
})

test('Return is only safe where the app itself says that it searches', () => {
  assert.equal(risk(checked(asked(), { ...NOTHING, does: 'enter', piece: 0 })), 'safe')
  assert.equal(risk(checked(asked(), { ...NOTHING, does: 'enter', piece: 3 })), 'waits')
})

test('words only go into a box, only once, and never into a password’s', () => {
  const write = (piece: number, text: number, isIn: number[] = [], pieces = PIECES) => checked(asked(isIn, pieces), { ...NOTHING, does: 'write', piece, text }).does
  assert.deepEqual([write(3, 1), write(0, 0), write(4, 1), write(3, 1, [0]), write(3, 7)], ['write', 'write', 'cannot', 'cannot', 'cannot'])
  const signIn = [...PIECES, { is: 'password box', words: 'Password', now: '' }]
  assert.equal(write(8, 1, [], signIn), 'cannot')
  assert.equal(risk(checked(asked([], signIn), { ...NOTHING, does: 'press', piece: 4 })), 'theirs')
})

test('words that lie there already wait too: from an earlier go, or their own', () => {
  assert.equal(press(4, 'Half a thought'), 'waits')
  const mine = { task: { goal: 'x', others: false } } as Partial<ToPress>
  assert.deepEqual([press(4, 'Half a thought', mine), press(4, 'I’m late', { ...mine, wrote: ['I’m late'] }), press(1, 'I’m late', { ...mine, wrote: ['I’m late'] })], ['safe', 'waits', 'safe'])
})

test('a part of a name is judged with the whole of it, and nothing is made up', () => {
  const pieces = [{ is: 'link', words: 'Delete this chat' }, { words: 'Read the rules and buy now' }], part = (piece: number, words: string) => checked({ ...asked([], pieces as typeof PIECES), task: { goal: 'x', others: false } }, { ...NOTHING, does: 'press', piece, words })
  assert.deepEqual([risk(part(0, 'this chat')), risk(part(1, 'buy now')), risk(part(1, 'the rules'))], ['waits', 'theirs', 'safe'])
  assert.ok(!('words' in part(0, 'another chat')))
})

test('a code or the numbers of a card are never written', () => {
  for (const name of ['Verification code', 'Enter the 6-digit code', 'PIN', 'CVV', 'Card number', 'One-time code', 'IBAN', 'Passcode']) assert.ok(isSecret(name), name)
  for (const name of ['Zip code', 'Promo code', 'Country code', 'Type a message', 'Search', 'Pinned note', 'Spinach']) assert.ok(!isSecret(name), name)
  assert.equal(checked(asked([], [...PIECES, { is: 'box', words: 'Verification code', now: '' }]), { ...NOTHING, does: 'write', piece: 8, text: 1 }).does, 'cannot')
})

test('a name can only make it more careful', () => {
  for (const name of ['Buy now', 'Pay $4', 'Allow', 'Agree', 'Confirm payment', 'Send money', 'Complete purchase', 'Place your order', 'Review and pay', 'Start free trial', 'Quick buy', 'Proceed to checkout']) assert.equal(careful('safe', name, 'button'), 'theirs', name)
  assert.equal(careful('safe', 'Shop > Buy now', 'menu item'), 'theirs')
  // The last message stands in a chat's row. Opening it isn't paying.
  for (const row of ['Dad: buy milk on the way', 'Mum, can you send money please', 'Sam 12:04 I’ll pay you back', 'Dad: call me back', 'Ada Share the $20 with Sam']) assert.equal(careful('safe', row), 'safe', row)
  for (const name of ['Voice call', 'Delete chat', 'Yes, delete it', 'Send']) assert.equal(careful('safe', name), 'waits', name)
  for (const name of ['Send', 'Delete chat', '➤', '', 'Voice call', '$4.99', 'Reply all']) assert.equal(careful('safe', name, 'button'), 'waits', name)
  for (const name of ['Send', 'Buy now', 'Open']) assert.equal(careful('theirs', name, 'button'), 'theirs', name)
  assert.deepEqual([careful('safe', 'Unsubscribe', 'link'), careful('safe', 'How to delete a chat for everybody', 'link')], ['waits', 'safe'])
})
