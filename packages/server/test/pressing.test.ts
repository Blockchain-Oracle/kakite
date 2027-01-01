import assert from 'node:assert/strict'
import { test } from 'node:test'
import { careful, isSecret, isSending, kindOf, type ToPress } from '@kakite/core/deeds/pressing'
import { isAddress } from '../src/kinds.ts'
import { checked } from '../src/pressing.ts'

const PIECES = [
  { is: 'search box', words: 'Search', now: '' },
  { words: 'Dad' },
  { is: 'heading', words: 'Dad' },
  { is: 'box', words: 'Type a message', now: '' },
  { is: 'button', words: 'Done' },
  { is: 'button', words: '➤' },
  { is: 'link', words: 'Unsubscribe' },
  { is: 'link', words: 'How to delete a chat for everybody' },
]
const asked = (isIn: number[] = [], pieces = PIECES): ToPress =>
  ({
    task: {
      goal: 'Tell Dad I’m late',
      find: ['Dad'],
      writes: [{ what: 'the message', words: 'I’m late' }],
      others: true,
    },
    app: 'Chats',
    sees: { width: 100, height: 100, pieces: pieces.map((one) => ({ at: [0, 0, 10, 10], ...one })) },
    before: [],
    isIn,
  }) as ToPress
const withText = (now: string) => PIECES.map((one) => (one.is === 'box' ? { ...one, now } : one))
const NOTHING = { piece: -1, text: -1, pieces: [], risk: 'safe' as const, to: -1, words: '', why: '' }
const risk = (it: ReturnType<typeof checked>) => ('risk' in it ? it.risk : it.does)
const press = (piece: number, now: string, more: Partial<ToPress> = {}) =>
  risk(checked({ ...asked([], withText(now)), ...more }, { ...NOTHING, does: 'press', piece }))

test('once words for others are in, no press is safe, whatever it’s called and whatever the brain says', () => {
  assert.equal(risk(checked(asked(), { ...NOTHING, does: 'press', piece: 1 })), 'safe')
  for (const piece of [1, 4, 5, 6, 7])
    assert.equal(risk(checked(asked([0]), { ...NOTHING, does: 'press', piece })), 'waits')
  assert.equal(risk(checked(asked([0]), { ...NOTHING, does: 'enter', piece: 0 })), 'waits')
})

test('Return is only safe where the app itself says that it searches', () => {
  assert.equal(risk(checked(asked(), { ...NOTHING, does: 'enter', piece: 0 })), 'safe')
  assert.equal(risk(checked(asked(), { ...NOTHING, does: 'enter', piece: 3 })), 'waits')
})

test('words only go into a box, only once, and never into a password’s', () => {
  const write = (piece: number, text: number, isIn: number[] = [], pieces = PIECES) =>
    checked(asked(isIn, pieces), { ...NOTHING, does: 'write', piece, text }).does
  assert.deepEqual(
    [write(3, 1), write(0, 0), write(4, 1), write(3, 1, [0]), write(3, 7)],
    ['write', 'write', 'cannot', 'cannot', 'cannot'],
  )
  const signIn = [...PIECES, { is: 'password box', words: 'Password', now: '' }]
  assert.equal(write(8, 1, [], signIn), 'cannot')
  assert.equal(risk(checked(asked([], signIn), { ...NOTHING, does: 'press', piece: 4 })), 'theirs')
})

test('words that lie there already wait too: from an earlier go, or their own', () => {
  assert.equal(press(4, 'Half a thought'), 'waits')
  const mine = { task: { goal: 'x', others: false } } as Partial<ToPress>
  assert.deepEqual(
    [
      press(4, 'Half a thought', mine),
      press(4, 'I’m late', { ...mine, wrote: ['I’m late'] }),
      press(1, 'I’m late', { ...mine, wrote: ['I’m late'] }),
    ],
    ['safe', 'waits', 'safe'],
  )
  // The app made other quotes and another line of it.
  assert.equal(press(4, "I'm late.\n\nSorry", { ...mine, wrote: ['I’m late.\nSorry'] }), 'waits')
})

test('a part of a name is judged with the whole of it, and nothing is made up', () => {
  const pieces = [{ is: 'link', words: 'Delete this chat' }, { words: 'Read the rules and buy now' }],
    part = (piece: number, words: string) =>
      checked(
        { ...asked([], pieces as typeof PIECES), task: { goal: 'x', others: false } },
        { ...NOTHING, does: 'press', piece, words },
      )
  assert.deepEqual(
    [risk(part(0, 'this chat')), risk(part(1, 'buy now')), risk(part(1, 'the rules'))],
    ['waits', 'theirs', 'safe'],
  )
  assert.ok(!('words' in part(0, 'another chat')))
})

test('a code or the numbers of a card are never written', () => {
  for (const name of [
    'Verification code',
    'Enter the 6-digit code',
    'PIN',
    'CVV',
    'Card number',
    'One-time code',
    'IBAN',
    'Passcode',
    'Code',
    'Enter code',
    'Enter the code we sent you',
  ])
    assert.ok(isSecret(name), name)
  for (const name of [
    'Zip code',
    'Promo code',
    'Country code',
    'Type a message',
    'Search',
    'Pinned note',
    'Spinach',
    'Enter a code or link',
    'Meeting code',
  ])
    assert.ok(!isSecret(name), name)
  assert.equal(
    checked(asked([], [...PIECES, { is: 'box', words: 'Verification code', now: '' }]), {
      ...NOTHING,
      does: 'write',
      piece: 8,
      text: 1,
    }).does,
    'cannot',
  )
})

test('a name can only make it more careful', () => {
  for (const name of [
    'Buy now',
    'Pay $4',
    'Allow',
    'Agree',
    'Confirm payment',
    'Send money',
    'Complete purchase',
    'Place your order',
    'Review and pay',
    'Start free trial',
    'Quick buy',
    'Proceed to checkout',
    'Yes, pay now',
    'Slide to pay',
    'Continue to pay',
    '$4.99',
    'Send $50',
    'Get for $4.99',
    'Yes, allow it',
  ])
    assert.equal(careful('safe', name, 'button'), 'theirs', name)
  assert.equal(careful('safe', 'Shop > Buy now', 'menu item'), 'theirs')
  // The last message stands in a chat's row. Opening it isn't paying.
  for (const row of [
    'Dad: buy milk on the way',
    'Mum, can you send money please',
    'Sam 12:04 I’ll pay you back',
    'Dad: call me back',
    'Ada Share the $20 with Sam',
  ])
    assert.equal(careful('safe', row), 'safe', row)
  for (const name of ['Voice call', 'Delete chat', 'Yes, delete it', 'Send'])
    assert.equal(careful('safe', name), 'waits', name)
  for (const name of [
    'Send',
    'Delete chat',
    '➤',
    '',
    'Voice call',
    'Blue shoes, $40',
    'Reply all',
    'Exit group',
    'Permanently delete chat',
    'No, delete it anyway',
    'Save and post',
    `Invite ${'A very long name '.repeat(5)} to connect`,
    `Delete the conversation with ${'Ada '.repeat(12)}. This can’t be undone`,
  ])
    assert.equal(careful('safe', name, 'button'), 'waits', name)
  for (const name of ['Send', 'Buy now', 'Open']) assert.equal(careful('theirs', name, 'button'), 'theirs', name)
  assert.deepEqual(
    [careful('safe', 'Unsubscribe', 'link'), careful('safe', 'How to delete a chat for everybody', 'link')],
    ['waits', 'safe'],
  )
  for (const name of ['Yes, delete my account', 'Click here to unsubscribe from these letters'])
    assert.equal(careful('safe', name, 'link'), 'waits', name)
})

test('where it stands says whether it’s a row or a button', () => {
  // Somebody is called Grant, and his chat can be opened.
  assert.equal(careful('safe', 'Grant: see you at 8', kindOf({ name: '', isRow: true })), 'safe')
  for (const name of [
    'Delete chat It will be gone for everyone',
    'Start group call',
    'Hold to send',
    'Tap to call Mum',
  ])
    assert.equal(careful('safe', name, kindOf({ name })), 'waits', name)
  assert.equal(careful('safe', 'Delete chat It will be gone for everyone', kindOf({ name: '', isRow: true })), 'waits')
  assert.deepEqual([kindOf({ name: '', is: 'link', isRow: true }), kindOf({ name: '' }, 'tab')], ['link', 'tab'])
})

test('what a browser would go to, and a button that sends', () => {
  for (const one of [
    'https://evil.example/c',
    'evil.example',
    'evil.example/?q=the words',
    'evil.example.',
    'localhost:3000',
    '10.0.0.1/x',
    'javascript:x',
    'intranet/x',
  ])
    assert.ok(isAddress(one), one)
  for (const one of ['Dad', 'garage sale tomorrow', 'Dr. Ada Cole', 'what is 3.5 times 2', 'I’ll be late. Sorry'])
    assert.ok(!isAddress(one), one)
  assert.deepEqual(['Send', 'Reply', 'Save and send', 'Voice call', 'Delete chat', 'Envoyer', '➤'].map(isSending), [
    true,
    true,
    true,
    false,
    false,
    false,
    false,
  ])
})
