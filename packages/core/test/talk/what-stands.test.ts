import assert from 'node:assert/strict'
import test from 'node:test'
import type { Line, Theirs, Yours } from '../../src/talk/kinds.ts'
import {
  besideOf,
  onItsWay,
  signedSoFar,
  wasSaid,
  whatStands,
  wholeWords,
  type Seen,
} from '../../src/talk/what-stands.ts'

const them = (id: string, more: Partial<Theirs> = {}): Theirs => ({
    by: 'them',
    id,
    at: 0,
    words: id,
    isDraft: false,
    unsure: [],
    ...more,
  }),
  you = (id: string, more: Partial<Yours> = {}): Yours => ({
    by: 'you',
    id,
    at: 0,
    words: id,
    is: 'said',
    upTo: 0,
    ...more,
  }),
  ids = (all: readonly (Line | { line: Line })[]) => all.map((one) => ('line' in one ? one.line : one).id)

const DOWN = { isUp: false, isRead: false, words: '' },
  UP = { isUp: true, isRead: false, words: 'I need' },
  sees = ({ now, ...more }: Partial<Omit<Seen, 'now'>> & { now?: Partial<Seen['now']> } = {}) =>
    whatStands({ now: { lines: [], ...now }, gets: { to: 'people' }, mine: DOWN, ...more })

test('nobody has said anything yet, and then what they say stands there', () => {
  assert.equal(sees().is, 'nobody yet')
  assert.equal(sees({ now: { lines: [them('one')] } }).is, 'theirs')
})
test('78: what you sign for Kakite never looks like something for them', () => {
  const lines = [them('one')]
  assert.deepEqual(sees({ now: { lines }, gets: { to: 'kakite', at: 'waits', wasOff: false }, mine: UP }), {
    is: 'asks',
    at: 'waits',
    words: '',
  })
  assert.deepEqual(
    sees({ gets: { to: 'kakite', at: 'asks', words: 'What time is it?', wasOff: false } }),
    { is: 'asks', at: 'has it', words: 'What time is it?' },
    'their hands are down again, and it stands there until the answer does',
  )
  assert.deepEqual(sees({ now: { lines }, gets: { to: 'kakite', at: 'asks', wasOff: false }, mine: UP }), {
    is: 'asks',
    at: 'has it',
    words: 'I need',
  })
  assert.deepEqual(sees({ now: { lines }, gets: { to: 'nobody', words: 'What?', wasOff: false } }), {
    is: 'whose',
    words: 'What?',
  })
})
test('4: your hands come before everything that goes on, and what’s being said comes before what they say', () => {
  const lines = [you('mine', { is: 'held' }), them('one')]
  assert.equal(sees({ now: { lines }, mine: UP }).is, 'signs')
  assert.equal(sees({ now: { lines } }).is, 'yours')
  assert.equal(sees({ now: { lines: [them('one')] }, mine: { ...DOWN, isRead: true } }).is, 'signs')
})
test('said, and nobody has answered yet: it’s never empty', () => {
  const line = you('mine')
  assert.deepEqual(sees({ now: { lines: [them('one'), line] } }), { is: 'said', line })
  assert.deepEqual(sees({ now: { lines: [line] }, justSaid: line }), { is: 'yours', line })
})
test('84: nobody listens, and that stands there, unless you’re signing', () => {
  const lines = [them('one')]
  assert.equal(sees({ now: { lines }, isStopped: true }).is, 'stopped')
  assert.equal(sees({ now: { lines }, isStopped: true, mine: UP }).is, 'signs')
})
test('Kakite’s answer stands until somebody says something', () => {
  const now = { lines: [them('one')] },
    after = { wasOff: false }
  assert.equal(sees({ now, hasAnswer: true, gets: { to: 'people', after } }).is, 'answer')
  assert.equal(sees({ now, hasAnswer: true }).is, 'theirs')
})

test('the last thing they said stands beside the signer until something else comes', () => {
  const lines = [them('one'), them('two')]
  assert.deepEqual(ids(besideOf(lines, undefined)), ['two'])
  assert.deepEqual(ids(wasSaid(lines, besideOf(lines, undefined))), ['one'])
  assert.deepEqual(ids(besideOf([...lines, you('mine')], undefined)), [])
})

test('what is still being signed stays beside the hands, also when you have said something meanwhile', () => {
  const lines = [
    them('done', { signed: { from: 0, to: 1 } }),
    them('now', { signed: { from: 1, to: 3 } }),
    you('mine'),
    them('next', { signed: { from: 3, to: 4 } }),
  ]
  assert.deepEqual(ids(besideOf(lines, 2)), ['now', 'next'])
  assert.deepEqual(ids(wasSaid(lines, besideOf(lines, 2))), ['mine', 'done'])
})

test('no more than three stand there: the one being signed and the two newest', () => {
  const lines = ['a', 'b', 'c', 'd', 'e'].map((id, i) => them(id, { signed: { from: i, to: i + 1 } }))
  assert.deepEqual(ids(besideOf(lines, 0)), ['a', 'd', 'e'])
  assert.deepEqual(ids(wasSaid(lines, besideOf(lines, 0))), ['c', 'b'])
})

test('on the table lies only what somebody really heard', () => {
  const lines = [
    you('waits', { is: 'held' }),
    you('I need one more day', { isCut: true, upTo: 8 }),
    you('stopped at once', { isCut: true, upTo: 0 }),
    you('Bye.'),
  ]
  assert.deepEqual(
    wasSaid(lines, []).map(({ words }) => words),
    ['Bye.', 'I need one …'],
  )
  assert.equal(onItsWay(lines)?.id, 'waits')
  assert.equal(onItsWay([you('Bye.')]), undefined)
})

test('a word that was begun was heard', () => {
  assert.equal(wholeWords('one more day', 5), 'one more')
  assert.equal(wholeWords('one more day', 0), '')
  assert.equal(wholeWords('one more day', 40), 'one more day')
})

test('the line goes exactly as far as it has been signed', () => {
  const line = { signed: { from: 2, to: 4 } }
  assert.equal(signedSoFar(line, { phase: 'signing', at: 0, through: 0.9 }), 0)
  assert.equal(signedSoFar(line, { phase: 'signing', at: 2, through: 0.5 }), 0.25)
  assert.equal(signedSoFar(line, { phase: 'signing', at: 3, through: 0.5 }), 0.75)
  assert.equal(signedSoFar(line, { phase: 'signing', at: 4, through: 0.2 }), 1)
  assert.equal(signedSoFar(line, { phase: 'done', at: 3, through: 1 }), 1)
  assert.equal(signedSoFar(line, { phase: 'words', at: 3, through: 0.4 }), 0)
  assert.equal(signedSoFar({}, { phase: 'signing', at: 3, through: 0.4 }), 0)
})
test('your camera went off by itself: what brings it back stands there, until somebody says something (rule 39)', () => {
  assert.equal(sees({ hasGoneOff: true }).is, 'went off')
  // Your own hands, and that nobody listens any more, say more than that.
  assert.equal(sees({ hasGoneOff: true, mine: UP }).is, 'signs')
  assert.equal(sees({ hasGoneOff: true, isStopped: true }).is, 'stopped')
})
test('they type, or learn a sign: it stays there while they do, and your hands still come first', () => {
  const lines = [them('one')],
    types = { is: 'they type' } as const,
    learns = { is: 'they learn', words: 'Thank you' } as const
  assert.deepEqual(sees({ now: { lines }, theirs: types }), types)
  assert.equal(sees({ now: { lines }, theirs: types, mine: UP }).is, 'signs')
  // Hands that go up while they learn are the ones that try it. Nobody hears them.
  assert.deepEqual(sees({ now: { lines }, theirs: learns, mine: UP }), learns)
  // Your key still means only Kakite (rule 78).
  assert.equal(sees({ now: { lines }, theirs: learns, gets: { to: 'kakite', at: 'waits', wasOff: false } }).is, 'asks')
})
