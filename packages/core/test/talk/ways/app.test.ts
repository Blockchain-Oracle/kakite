// A talk in another app: who can hear you there, and what's in the way, one thing at a time (rules 46, 47, 63).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Fault } from '../../../src/faults.ts'
import type { Line, Yours } from '../../../src/talk/kinds.ts'
import {
  begins,
  canBeHeard,
  changedTo,
  inTheWayThere,
  isMissing,
  waiting,
  type AppCall,
  type AppWays,
  type InApp,
} from '../../../src/talk/ways/app.ts'

const ZOOM: AppCall = { id: 'us.zoom.xos', key: 'us.zoom.xos', name: 'Zoom', since: 1, hearsUs: true },
  OTHER: AppCall = { ...ZOOM, hearsUs: false, microphone: 'AirPods' },
  ON: InApp = { ...begins(ZOOM), isOn: true, microphone: 'in', isMuted: false },
  yours = (is: Yours['is']): Line => ({ by: 'you', id: '1', at: 0, words: 'I need one more day.', is, upTo: 0 })

const pressed: string[] = [],
  press = (name: string) => () => void pressed.push(name),
  WAYS: AppWays = {
    goOn: press('go on'),
    putIn: press('put in'),
    copies: ({ words }) => void pressed.push(`copies ${words}`),
    looked: (id) => void pressed.push(`looked ${id}`),
    again: press('again'),
    knowsMuted: press('knows'),
    hears: (who) => void pressed.push(`hears ${who}`),
    late: (id, isWanted) => void pressed.push(`late ${id} ${isWanted}`),
    showSwitch: press('switch'),
    unmutes: press('unmutes'),
    picks: press('picks'),
  }
const way = (it: InApp, lines: Line[] = [], isGoing = true, ways = WAYS) => inTheWayThere(it, { lines }, ways, isGoing)
const names = (it: ReturnType<typeof way>) => it?.acts?.map(([name]) => name)

test('rule 46: nothing is said before the yes, and then only where it listens to Kakite', () => {
  assert.equal(canBeHeard({ ...ON, isOn: false }), false)
  assert.equal(canBeHeard(ON), true)
  assert.equal(canBeHeard({ ...ON, call: OTHER }), false)
  assert.equal(canBeHeard({ ...ON, isMuted: true }), false)
})

test('the microphone changes in the middle: it stops, and goes on only by a press', () => {
  const now = changedTo(ON, OTHER, 10)
  assert.equal(now.hasChanged, true)
  assert.equal(canBeHeard(now), false)
  assert.equal(way(now, [], false)?.says, 'I stopped. The microphone changed.')
  // Back on ours by itself: it still waits for the press.
  assert.equal(canBeHeard(changedTo(now, ZOOM, 20)), false)
})

test('headphones change in a moment, and nothing stops', () => {
  const gone = changedTo(ON, { ...ZOOM, hearsUs: false, gone: { plays: false } }, 1_000),
    back = changedTo(gone, ZOOM, 3_000)
  assert.equal(back.hasChanged, undefined)
  assert.equal(canBeHeard(back), true)
})

test('after longer than that it may be another meeting, so it asks', () => {
  const gone = changedTo(ON, { ...ZOOM, hearsUs: false, gone: { plays: false } }, 1_000)
  assert.equal(changedTo(gone, ZOOM, 9_000).hasChanged, true)
})

test('muted for a minute is the same meeting, and it goes on by itself', () => {
  const { isMuted: _, ...unseen } = ON,
    gone = changedTo(unseen, { ...ZOOM, hearsUs: false, gone: { plays: true } }, 1_000)
  assert.equal(way(gone, [yours('press')])?.says, 'You’re muted in Zoom, so they can’t hear this.')
  assert.equal(changedTo(gone, ZOOM, 61_000).hasChanged, undefined)
})

test('before its own microphone is used nothing has changed, it only isn’t picked yet', () => {
  const now = { ...ON, call: OTHER }
  assert.equal(isMissing(now), true)
  assert.equal(changedTo(now, { ...OTHER, microphone: 'USB' }, 5).hasChanged, undefined)
  assert.deepEqual(names(way({ ...now, picksAnother: true }, [yours('press')])), [
    'Do it for me',
    'Copy it for the chat',
  ])
  const { picks: _, ...blind } = WAYS
  assert.deepEqual(names(way({ ...now, picksAnother: true }, [yours('press')], true, blind)), ['Copy it for the chat'])
})

test('two apps listen: silent until they say who, and once more when it’s another one', () => {
  const both = changedTo(ON, { ...ZOOM, also: { id: 'com.google.Chrome', name: 'Chrome' } }, 5)
  assert.equal(canBeHeard(both), false)
  assert.equal(way(both, [], false)?.more, 'Zoom and Chrome are both listening. I’m silent until you say.')
  assert.deepEqual(names(way(both, [], false)), ['Zoom', 'Chrome', 'Both'])
  const settled = { ...both, whoHears: 'both' }
  assert.equal(canBeHeard(settled), true)
  assert.equal(
    canBeHeard(changedTo(settled, { ...ZOOM, also: { id: 'com.apple.VoiceMemos', name: 'Voice Memos' } }, 9)),
    false,
  )
})

test('that they can’t hear you only stands there when you want to say something', () => {
  const out: InApp = { ...ON, microphone: 'out', call: OTHER }
  assert.equal(way(out, [], false), undefined)
  assert.equal(way(out)?.says, 'They can’t hear you yet.')
  assert.equal(way({ ...ON, isMuted: true }, [], false), undefined)
})

test('where the button can’t be seen it says so once', () => {
  const { isMuted: _, ...unseen } = ON
  assert.equal(way(unseen)?.is, 'cant')
  assert.equal(way({ ...unseen, knowsMuted: true }), undefined)
  // And nothing waits for that: whoever isn't muted is heard.
  assert.equal(canBeHeard(unseen), true)
})

test('what waited too long is asked about, with its words', () => {
  const late = way(ON, [yours('late')], false)
  assert.equal(late?.yours, 'I need one more day.')
  late?.acts?.[1]?.[1]()
  assert.equal(pressed.at(-1), 'late 1 false')
})

test('it can’t hear them: that comes before everything about your voice', () => {
  const now = inTheWayThere(
    { ...ON, isMuted: true },
    { lines: [yours('press')], deaf: new Fault('may-not-hear') },
    WAYS,
    true,
  )
  assert.deepEqual(names(now), ['Show me the switch'])
})

test('what came in the middle is counted', () => {
  assert.deepEqual([0, 1, 3].map(waiting), [undefined, '1 waits', '3 wait'])
})
