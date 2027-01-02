// The numbers are the rules in context/plan/rules.md.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nothing, put, type Facts } from '../../src/now/now.ts'
import type { Want } from '../../src/now/wants.ts'
import { makeHolder, type Holder, type Slot } from './holder.ts'
import { randomPlay } from './random.ts'

const calm: Partial<Facts> = {
  hands: 'down',
  typing: false,
  password: false,
  shared: false,
  focus: false,
  there: true,
  sounds: [],
}
const begin = () => {
  const it = makeHolder()
  it.news(0, calm)
  return it
}
/** Who has it now. */
const has = (it: Holder, slot: Slot) => it.turns[slot]?.id
type Rest = Record<string, unknown>
const wants = (it: Holder, at: number, id: string, needs: Want['needs'], why: string, rest: Rest = {}) =>
  it.want(at, { id, needs, why, window: 'engine', since: at, otherwise: 'wait', ...rest } as unknown as Want)
const meets = (it: Holder, at: number, id = 'meet') => it.news(at, { talk: { id, with: 'link' } })
const rings = (at: number, app = 'whatsapp') => ({
  sounds: [{ app, plays: at, shows: { since: at, buttons: ['Accept', 'Decline'] } }],
})

test('three thousand sequences in any order, also ones that can’t happen', () => {
  for (let seed = 1; seed <= 3_000; ++seed) assert.deepEqual(randomPlay(seed).bad, [])
})

test('38: a camera that had to close stays closed: locked, a password, 40 s', () => {
  const both: [Partial<Facts>, Partial<Facts>][] = [
    [{ awake: false }, { awake: true, ...calm }],
    [{ password: true }, { password: false }],
  ]
  for (const [closes, opens] of both) {
    const it = begin()
    wants(it, 1_000, 'mine', 'camera', 'to sign')
    assert.equal(has(it, 'camera'), 'mine')
    it.news(5_000, closes)
    assert.equal(has(it, 'camera'), undefined)
    it.news(9_000, opens)
    assert.equal(has(it, 'camera'), undefined)
  }
  const it = begin()
  wants(it, 1_000, 'mine', 'camera', 'to sign')
  it.news(20_000, { typing: true })
  it.until(40_999)
  assert.ok(has(it, 'camera'))
  it.until(41_000)
  assert.equal(has(it, 'camera'), undefined)
})
test('78: one question for Kakite, and then your words go to the people again', () => {
  const it = begin()
  meets(it, 0)
  wants(it, 1_000, 'to-them', 'camera', 'to sign')
  it.news(2_000, { hands: 'up' })
  wants(it, 3_000, 'private', 'camera', 'to ask')
  assert.equal(has(it, 'camera'), 'to-them', 'not in the middle of a sentence')
  it.news(4_000, { hands: 'down' })
  assert.equal(has(it, 'camera'), 'private')
  it.done(9_000, 'private')
  assert.equal(has(it, 'camera'), 'to-them')
})
test('43: your picture stays when your hands rest, and when you ask Kakite something', () => {
  const it = begin()
  meets(it, 0)
  wants(it, 1_000, 'picture', 'camera', 'to be seen')
  wants(it, 1_000, 'mine', 'camera', 'to sign')
  it.until(60_000)
  assert.deepEqual([has(it, 'camera'), has(it, 'seen')], [undefined, 'picture'])
})
test('somebody who rings twice in a minute is seen twice', () => {
  const it = begin()
  it.news(1_000, rings(1_000))
  assert.equal(has(it, 'card'), 'rings:whatsapp:1000')
  it.done(4_000, 'rings:whatsapp:1000')
  it.news(5_000, { sounds: [] })
  assert.equal(has(it, 'card'), undefined)
  it.news(15_000, rings(15_000))
  assert.equal(has(it, 'card'), 'rings:whatsapp:15000')
})
test('hands up: a call is small, an alarm waits, and between two sentences nothing jumps up', () => {
  const it = begin()
  it.news(1_000, { hands: 'up', due: [{ id: 'tea', at: 2_000, is: 'timer' }] })
  it.news(3_000, rings(3_000))
  assert.deepEqual([has(it, 'card'), has(it, 'small')], [undefined, 'rings:whatsapp:3000'])
  it.news(4_000, { hands: 'down' })
  it.news(4_600, { hands: 'up' })
  assert.equal(has(it, 'card'), undefined)
  it.news(8_000, { hands: 'down', sounds: [] })
  it.until(9_500)
  assert.equal(has(it, 'card'), 'due:tea:2000')
})
test('a sentence for the first meeting is never said in the next one', () => {
  const it = begin()
  meets(it, 0, 'one')
  wants(it, 1_000, 'a', 'voice', '', { to: ['one'], from: 'hands' })
  wants(it, 1_100, 'b', 'voice', '', { to: ['one'], from: 'hands' })
  assert.equal(has(it, 'voice'), 'a')
  meets(it, 2_000, 'two')
  assert.equal(has(it, 'voice'), undefined)
  meets(it, 3_000, 'one')
  assert.equal(has(it, 'voice'), undefined, 'and not later by itself either')
})
test('unknown is never a no: who hears, a shared screen, is somebody there', () => {
  for (const what of [{ shared: 'unknown' }, { there: 'unknown' }] as const) {
    const it = begin()
    it.news(100, what)
    wants(it, 200, 'offer', 'card', 'offer', { offer: { kind: 'typing' } })
    assert.equal(has(it, 'card'), undefined)
  }
  const closed = begin()
  closed.news(100, { password: 'unknown' })
  wants(closed, 200, 'mine', 'camera', 'to sign')
  assert.equal(has(closed, 'camera'), undefined)
  closed.news(300, { password: false })
  assert.equal(has(closed, 'camera'), 'mine')
  const it = begin()
  meets(it, 0)
  it.news(100, { sounds: 'unknown' })
  wants(it, 200, 'a', 'voice', '', { to: ['meet'], from: 'hands' })
  assert.equal(has(it, 'voice'), undefined)
})
test('the clock set back an hour: news still counts', () => {
  const it = begin()
  it.news(3_600_000, { hands: 'up' })
  it.news(1_000, { hands: 'down' })
  assert.equal(it.now.hands, 'down')
})
test('a slow look never overwrites something newer, and the same news is no news', () => {
  const newer = put(nothing(0), 1_000, { typing: true }).now
  assert.equal(put(newer, 1_100, { typing: false }, 900).now.typing, true)
  assert.equal(put(newer, 1_100, { typing: true }).isNews, false)
})

test('62 to 64: an offer may come when nobody knows about the Focus, and never when it’s on', () => {
  for (const [focus, comes] of [
    ['unknown', 'offer'],
    [false, 'offer'],
    [true, undefined],
  ] as const) {
    const it = begin()
    it.news(100, { focus })
    wants(it, 200, 'offer', 'card', 'offer', { offer: { kind: 'typing' } })
    assert.equal(has(it, 'card'), comes)
  }
})
test('37: the microphone stays until you stop it, and a knock is listened for again after the talk', () => {
  const it = begin()
  wants(it, 1_000, 'knock', 'microphone', 'home')
  wants(it, 2_000, 'dad', 'microphone', 'talk')
  assert.equal(has(it, 'microphone'), 'dad')
  it.until(60 * 60_000)
  assert.equal(has(it, 'microphone'), 'dad')
  it.done(60 * 60_000, 'dad')
  assert.equal(has(it, 'microphone'), 'knock')
})
test('84: locked, nobody is listened to, and the talk doesn’t begin again by itself', () => {
  const it = begin()
  wants(it, 1_000, 'dad', 'microphone', 'talk')
  it.news(5_000, { awake: false })
  assert.equal(has(it, 'microphone'), undefined)
  it.news(9_000, { awake: true, ...calm })
  assert.equal(has(it, 'microphone'), undefined)
})
const plays = (at: number) => ({ sounds: [{ app: 'whatsapp', plays: at }] })
test('36: a video is asked about after a second and a half, a voice note you’ve just recorded after six', () => {
  const it = begin()
  it.news(1_000, plays(1_000))
  it.until(2_499)
  assert.equal(has(it, 'card'), undefined)
  it.until(2_500)
  assert.equal(has(it, 'card'), 'sound:whatsapp:1000')
  const note = begin()
  note.news(1_000, { sounds: [{ app: 'whatsapp', hears: 1_000 }] })
  note.news(9_000, { sounds: [] })
  note.news(10_000, plays(10_000))
  note.until(15_999)
  assert.equal(has(note, 'card'), undefined)
  note.until(16_000)
  assert.equal(has(note, 'card'), 'sound:whatsapp:10000')
})
test('while an app listens, nobody is asked about its sound: you’re dictating, or recording', () => {
  const it = begin()
  it.news(1_000, { sounds: [{ app: 'browser', plays: 1_000, hears: 1_000 }] })
  it.until(60_000)
  assert.equal(has(it, 'card'), undefined)
})
test('46: a meeting is asked about, also when nobody can say who sees your screen. Not when it’s surely shared', () => {
  const meeting = { sounds: [{ app: 'zoom', plays: 0, hears: 1_000, call: { name: 'Zoom', since: 3_000 } }] }
  for (const [shared, comes] of [
    ['unknown', 'call:zoom:3000'],
    [true, undefined],
  ] as const) {
    const it = begin()
    it.news(3_000, { shared, ...meeting })
    assert.equal(has(it, 'card'), comes)
  }
})
test('a card goes by itself after a while, but never from under the mouse', () => {
  const it = begin()
  wants(it, 1_000, 'letter', 'card', 'finished')
  it.news(5_000, { pointed: true })
  it.until(30_000)
  assert.equal(has(it, 'card'), 'letter')
  it.news(30_000, { pointed: false })
  it.until(37_999)
  assert.equal(has(it, 'card'), 'letter')
  it.until(38_000)
  assert.equal(has(it, 'card'), undefined)
})
test('63: what waits for your yes comes before something finished, and the letter isn’t stuck behind it', () => {
  const it = begin()
  it.news(500, { hands: 'up' })
  wants(it, 1_000, 'film', 'card', 'finished')
  wants(it, 1_100, 'letter', 'card', 'yes')
  it.news(2_000, { hands: 'down' })
  it.until(4_000)
  assert.equal(has(it, 'card'), 'letter')
  it.done(9_000, 'letter')
  assert.equal(has(it, 'card'), 'film')
})
test('what you press goes over a meeting that’s being signed, and then the meeting is there again', () => {
  const it = begin()
  wants(it, 1_000, 'meeting', 'card', 'goes on')
  wants(it, 5_000, 'mine', 'card', 'pressed')
  assert.equal(has(it, 'card'), 'mine')
  it.done(9_000, 'mine')
  assert.equal(has(it, 'card'), 'meeting')
})
test('a video waits while you sign, and isn’t cut off in the middle of a sentence', () => {
  const it = begin()
  wants(it, 1_000, 'video', 'signer', 'sound')
  it.news(1_100, { signing: { of: 'video', since: 1_100 } })
  it.news(2_000, { hands: 'up' })
  assert.equal(has(it, 'signer'), 'video')
  it.news(3_000, { signing: undefined })
  assert.equal(has(it, 'signer'), undefined)
  it.news(6_000, { hands: 'down' })
  it.until(7_500)
  assert.equal(has(it, 'signer'), 'video')
})
test('an alarm comes over an answer you’re reading, and then the answer is there again. What you press next comes over the alarm', () => {
  const it = begin()
  wants(it, 1_000, 'answer', 'card', 'pressed')
  it.news(2_000, { due: [{ id: 'pasta', at: 10_000, is: 'timer' }] })
  it.until(10_000)
  assert.equal(has(it, 'card'), 'due:pasta:10000')
  wants(it, 12_000, 'newer', 'card', 'pressed')
  assert.equal(has(it, 'card'), 'newer')
  it.done(13_000, 'newer')
  assert.equal(has(it, 'card'), 'due:pasta:10000')
  it.news(14_000, { due: [] })
  assert.equal(has(it, 'card'), 'answer')
})
test('while there’s a meeting, nobody is asked about a second sound, and nothing is offered', () => {
  const it = begin()
  it.news(1_000, { sounds: [{ app: 'zoom', plays: 0, hears: 1, call: { name: 'Zoom', since: 1_000 } }] })
  it.done(2_000, 'call:zoom:1000')
  it.news(3_000, {
    sounds: [
      { app: 'zoom', plays: 0, hears: 1, call: { name: 'Zoom', since: 1_000 } },
      { app: 'browser', plays: 3_000 },
    ],
  })
  wants(it, 20_000, 'offer', 'card', 'offer', { offer: { kind: 'typing' } })
  it.until(60_000)
  assert.equal(has(it, 'card'), undefined)
})
test('64: with the camera open an offer stays as long as the camera, because they can answer it by signing', () => {
  const offers = (hands: 'away' | 'down') => {
    const it = begin()
    it.news(100, { hands })
    wants(it, 200, 'offer', 'card', 'offer', { offer: { kind: 'typing' } })
    assert.equal(has(it, 'card'), 'offer')
    it.until(30_000)
    return it
  }
  assert.equal(has(offers('away'), 'card'), undefined)
  const it = offers('down')
  assert.equal(has(it, 'card'), 'offer')
  it.news(40_000, { hands: 'away' })
  it.until(60_000)
  assert.equal(has(it, 'card'), undefined)
})
