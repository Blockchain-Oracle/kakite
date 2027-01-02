import assert from 'node:assert/strict'
import test from 'node:test'
import { Fault } from '../../src/faults.ts'
import type { TalkNow, Theirs } from '../../src/talk/kinds.ts'
import type { Talk } from '../../src/talk/talk.ts'
import { cannotHear, inTheWay, troubleOf, type From, type Ways } from '../../src/talk/trouble.ts'

const done: string[] = [],
  does = (name: string) => () => void done.push(name),
  // Only what's pressed here.
  talk = {
    forget: (is: boolean) => done.push(`forget ${is}`),
    ask: does('ask'),
    sure: does('sure'),
    closer: does('closer'),
    fine: does('fine'),
    open: does('open'),
  } as unknown as Talk,
  they = (words: string, more: Partial<Theirs> = {}): Theirs => ({
    by: 'them',
    id: '1',
    at: 0,
    words,
    isDraft: false,
    unsure: [],
    ...more,
  }),
  now = (more: Partial<TalkNow> = {}) => ({ lines: [], language: 'en-US', ...more }) as unknown as TalkNow,
  ways: Ways = { type: does('type'), large: () => {}, tellWhere: does('tells where') },
  acts = (its: { acts?: readonly (readonly [string, () => void])[] } | undefined) => its?.acts?.map(([name]) => name),
  sees = (more: Partial<TalkNow>, from?: From) => inTheWay(talk, now(more), undefined, from)

test('who asks for nothing to be written down is one press away from it', () => {
  const its = sees({ lines: [they('Please don’t write this down.')] })
  assert.deepEqual([its?.says, acts(its)], ['', ['Write nothing down']])
  its!.acts![0]![1]()
  assert.equal(done.pop(), 'forget true')
  // It's off already, or nobody said it to you.
  assert.equal(sees({ lines: [they('Please don’t write this down.')], isForgetting: true }), undefined)
  assert.equal(sees({ lines: [they('Please don’t write this down.')] }, 'a video'), undefined)
})
test('a number it isn’t sure of is asked about, and only whoever talks to you can be asked', () => {
  const lines = [they('It costs 3.15.', { unsure: [{ word: '3.15', or: '3.50' }] as never })]
  assert.deepEqual(acts(sees({ lines })), ['Ask them', 'It’s 3.15'])
  assert.deepEqual(acts(sees({ lines }, 'a video')), ['I see'])
})
test('it’s too loud: who talks to you comes closer, and among others you go closer yourself', () => {
  assert.deepEqual(acts(sees({ hard: 'noise' })), ['Ask them to come closer'])
  const around = sees({ hard: 'noise' }, 'around')
  assert.deepEqual(
    [around?.says, around?.more, acts(around)],
    ['I can’t follow.', 'Too many talk at once. Go closer to one of them.', undefined],
  )
})
test('nobody can be heard: it says why, and there’s always a way on', () => {
  const off = new Fault('mic-off')
  assert.deepEqual(acts(cannotHear(talk, now({ deaf: off }), ways)), ['Show me the switch'])
  assert.deepEqual(acts(cannotHear(talk, now({ deaf: off }), { ...ways, openMicSwitch: does('opens') })), [
    'Turn it on',
  ])
  assert.deepEqual(acts(cannotHear(talk, now({ deaf: off }), { ...ways, hasBeenTold: true })), ['Try again'])
  assert.deepEqual(acts(cannotHear(talk, now({ deaf: new Fault('no-internet') }), ways)), ['Type'])
  assert.deepEqual(
    acts(cannotHear(talk, now({ deaf: new Fault('cant-hear') }), { ...ways, copyAddress: does('copies') })),
    ['Copy the address'],
  )
})
test('that nobody is heard goes before everything else that’s in the way', () => {
  const its = troubleOf(talk, now({ hard: 'noise', deaf: new Fault('mic-off') }), undefined, ways)
  assert.equal(its?.is, 'deaf')
})
