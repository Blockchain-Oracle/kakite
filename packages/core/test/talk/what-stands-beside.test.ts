// Rule 42: the other side never disappears. Beside a meeting only their side stands, whatever you do at the camera.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Person, Theirs, Yours } from '../../src/talk/kinds.ts'
import { speakerOf, standsBeside, type SeenBeside } from '../../src/talk/what-stands-beside.ts'

const theirs = (id: string, more: Partial<Theirs> = {}): Theirs => ({
  by: 'them',
  id,
  at: 0,
  words: `words ${id}`,
  isDraft: false,
  unsure: [],
  ...more,
})
const yours = (more: Partial<Yours> = {}): Yours => ({
  by: 'you',
  id: 'y',
  at: 0,
  words: 'mine',
  is: 'said',
  upTo: 0,
  ...more,
})
const seen = (lines: SeenBeside['now']['lines'], more: Partial<SeenBeside> = {}): SeenBeside => ({
  now: { lines },
  isYours: false,
  hasAnswer: false,
  ...more,
})
const shown = (it: ReturnType<typeof standsBeside>) => (it.is === 'theirs' ? it.lines.map(({ id }) => id) : it.is)

test('before anybody has said something, and while the Mac learns to hear', () => {
  assert.deepEqual(standsBeside(seen([])), { is: 'nobody yet' })
  assert.deepEqual(standsBeside({ ...seen([]), now: { lines: [], getting: 0.4 } }), { is: 'getting ready', part: 0.4 })
})
test('what they said last stays, also when you’ve answered it', () => {
  assert.deepEqual(shown(standsBeside(seen([theirs('a'), theirs('b'), yours()]))), ['b'])
})
test('they talk while your hands are up: it stands there at once, and says when it’s signed', () => {
  const it = standsBeside(seen([theirs('a'), theirs('b', { isDraft: true })], { isYours: true }))
  assert.deepEqual(shown(it), ['b'])
  assert.equal(it.is === 'theirs' && it.waits, 'hands')
  // You only listen, so it's signed right away and nothing has to be said about it.
  const now = standsBeside(seen([theirs('b', { isDraft: true })]))
  assert.equal(now.is === 'theirs' && now.waits, undefined)
})
test('Kakite’s answer is signed in the same place, and somebody who talks meanwhile comes right after it', () => {
  const answers = { hasAnswer: true, signsAt: 4 }
  assert.deepEqual(standsBeside(seen([theirs('a', { signed: { from: 2, to: 3 } })], answers)), { is: 'answer' })
  const it = standsBeside(
    seen([theirs('a', { signed: { from: 2, to: 3 } }), theirs('b', { signed: { from: 5, to: 6 } })], answers),
  )
  assert.deepEqual(shown(it), ['b'])
  assert.equal(it.is === 'theirs' && it.waits, 'answer')
})
test('what you missed is there until you’ve seen it', () => {
  assert.deepEqual(
    standsBeside({ ...seen([theirs('a')]), now: { lines: [theirs('a')], missed: { since: 0, is: 'reading' } } }),
    {
      is: 'missed',
    },
  )
})

const called = (people: Person[], voice?: number, who?: string) => {
  const { name, isNew, n } = speakerOf({ people, who }, { voice })
  return [name, isNew, n]
}
test('whoever talks has a name, or is asked about', () => {
  const maya = { id: 1, n: 1, name: 'Maya' },
    somebody = { id: 2, n: 2 },
    another = { id: 3, n: 3 }
  assert.deepEqual(called([maya], 1), ['Maya', false, undefined])
  assert.deepEqual(called([maya, somebody], 2), ['Someone', true, undefined])
  assert.deepEqual(called([maya, somebody, another], 3), ['Person 3', true, 3])
  // The first words, before any voice is known. And a phone call to somebody they've named.
  assert.deepEqual(called([]), ['Someone', true, undefined])
  assert.deepEqual(called([], undefined, 'Mom'), ['Mom', false, undefined])
  assert.deepEqual(called([{ id: 1, n: 1, isMe: true }], 1).slice(1), [false, undefined])
})
