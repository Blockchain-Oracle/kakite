// Only you are read. A mistake here would read somebody who never asked for it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { couldBeYou, frameFor, hideFor, sameAs } from '../src/signing/cut.ts'

const CAMERA = { width: 1280, height: 720 },
  SHAPE = { width: 640, height: 480 }
const you = { x: 0.26, y: 0.3, width: 0.16 },
  other = { x: 0.76, y: 0.3, width: 0.14 }

test('missed for a look, you never turn into whoever is next to you', () => {
  assert.equal(sameAs(you, [other]), undefined)
  assert.equal(sameAs(you, []), undefined)
  const moved = { ...you, x: 0.31 }
  assert.equal(sameAs(you, [other, moved]), moved)
})

test('everybody next to you is painted over, on both sides, and you are not', () => {
  const middle = { x: 0.5, y: 0.3, width: 0.12 },
    left = { x: 0.2, y: 0.3, width: 0.12 },
    right = { x: 0.8, y: 0.3, width: 0.12 }
  for (const [me, ...them] of [
    [you, other],
    [other, you],
    [middle, left, right],
  ] as const) {
    const frame = frameFor(CAMERA, SHAPE, me),
      hide = hideFor(CAMERA, frame, me, them)
    const isHidden = ({ x }: { x: number }) => {
      const at = x * CAMERA.width - frame.x
      return at < 0 || at > frame.width || hide.some((one) => at >= one.x && at <= one.x + one.width)
    }
    assert.ok(them.every(isHidden))
    assert.ok(!isHidden(me))
  }
})

test('what’s cut out always has the shape Sign-Speak reads, and stays inside the picture', () => {
  for (const me of [
    undefined,
    { x: 0.02, y: 0.1, width: 0.05 },
    { x: 0.98, y: 0.95, width: 0.3 },
    { x: 0.5, y: 0.4, width: 0.12 },
  ]) {
    const { x, y, width, height } = frameFor(CAMERA, SHAPE, me)
    assert.ok(Math.abs(width / height - 4 / 3) < 1e-9)
    assert.ok(x >= 0 && y >= 0 && x + width <= 1280.001 && y + height <= 720.001)
  }
})

test('somebody far behind you is not asked about', () =>
  assert.deepEqual(couldBeYou([you, { x: 0.6, y: 0.2, width: 0.05 }]), [you]))
