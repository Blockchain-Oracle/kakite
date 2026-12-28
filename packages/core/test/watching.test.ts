// When signing starts and ends decides what's read at all, and it can't be seen from the screen why it went wrong.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cutFor, couldBeYou } from '../src/signing/cut.ts'
import { watchSigning, type Happens, type Point } from '../src/signing/watching.ts'

const EVERY_MS = 100
/** A hand whose wrist and fingertips are this high, 0 at the top, moved a little sideways. */
const hand = (y: number, x = 0.5): Point[] => Array.from({ length: 21 }, () => ({ x, y }))

/** Plays what the camera would see: how long, how high the hand is (nothing: no hand), and whether it moves. */
function play(scenes: { forMs: number; high?: number; moves?: boolean }[]) {
  const look = watchSigning(0), happened: [Happens, number][] = []
  let at = 0
  for (const { forMs, high, moves = true } of scenes)
    for (const end = at + forMs; at < end; at += EVERY_MS) {
      const { happens } = look({ at, dark: false, hands: high === undefined ? [] : [hand(high, moves ? 0.5 + 0.1 * Math.sin(at / 150) : 0.5)] })
      if (happens) happened.push([happens, at])
    }
  return happened
}
const names = (all: [Happens, number][]) => all.map(([name]) => name)

test('hands up, sign, hands down', () => {
  assert.deepEqual(names(play([{ forMs: 1_000 }, { forMs: 3_000, high: 0.5 }, { forMs: 1_500, high: 0.95 }])), ['starts', 'ends'])
})

test('a hand missed for a second in the middle ends nothing', () => {
  assert.deepEqual(names(play([{ forMs: 2_000, high: 0.4 }, { forMs: 1_000 }, { forMs: 2_000, high: 0.4 }, { forMs: 1_000, high: 0.95 }])), ['starts', 'ends'])
})

test('thinking with your hands up closes a sentence and never the turn', () => {
  assert.deepEqual(names(play([{ forMs: 3_000, high: 0.5 }, { forMs: 8_000, high: 0.5, moves: false }, { forMs: 3_000, high: 0.5 }, { forMs: 1_000, high: 0.95 }])), ['starts', 'pauses', 'goes on', 'ends'])
})

test('a hand that only passes by isn’t signing', () => {
  assert.deepEqual(names(play([{ forMs: 1_000 }, { forMs: 300, high: 0.6 }, { forMs: 2_000, high: 0.95 }])).filter((name) => name === 'ends'), [])
})

test('nobody there for a long time ends it', () => {
  assert.equal(names(play([{ forMs: 21_000 }]))[0], 'nobody')
})

const camera = { width: 1280, height: 720 }, shape = { width: 640, height: 480 }
test('what’s cut out always has the shape Sign-Speak reads, and stays inside the picture', () => {
  for (const you of [undefined, { x: 0.02, y: 0.1, width: 0.05 }, { x: 0.98, y: 0.95, width: 0.3 }, { x: 0.5, y: 0.4, width: 0.12 }]) {
    const { x, y, width, height } = cutFor(camera, shape, you)
    assert.ok(Math.abs(width / height - 4 / 3) < 1e-9)
    assert.ok(x >= 0 && y >= 0 && x + width <= 1280.001 && y + height <= 720.001)
  }
})

test('somebody else in the picture is painted over, and you never are', () => {
  const you = { x: 0.3, y: 0.4, width: 0.12 }, other = { x: 0.6, y: 0.4, width: 0.1 }
  const { x, hide } = cutFor(camera, shape, you, other)
  assert.ok(hide)
  const from = x + hide.x, to = from + hide.width
  assert.ok(you.x * 1280 < from && other.x * 1280 > from && (other.x * 1280 < to || to >= x + 959))
})

test('somebody far behind you isn’t asked about', () => {
  assert.equal(couldBeYou([{ x: 0.5, y: 0.4, width: 0.2 }, { x: 0.8, y: 0.3, width: 0.06 }]).length, 1)
})
