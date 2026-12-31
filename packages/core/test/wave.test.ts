// The camera may wait for hours. Starting by itself would film somebody who never asked for it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { SeenFace } from '../src/signing/hands.worker.ts'
import type { Point } from '../src/signing/watching.ts'
import { watchForWave, type WaveLook } from '../src/signing/wave.ts'

const YOU: SeenFace = { x: 0.66, y: 0.35, width: 0.24, turned: 0.03 }

/** An open hand, wrist below, leaning so far that its middle fingertip is `lean` to the side. */
function hand({ x = 0.3, y = 0.5, long = 0.28, lean = 0, isFist = false } = {}): Point[] {
  return Array.from({ length: 21 }, (_, i) => {
    if (i === 0) return { x, y }
    const along = isFist ? [0.4, 0.55, 0.5, 0.4][(i - 1) % 4]! : [0.45, 0.7, 0.85, 1][(i - 1) % 4]!
    const across = (Math.floor((i - 1) / 4) - 2) * 0.03
    return { x: x + across + lean * along, y: y - long * along }
  })
}

type Scene = (seconds: number) => Partial<WaveLook>
/** What it says over two and a half seconds of this, then with the hand down. */
function watch(scene: Scene, perSecond = 15) {
  const ask = watchForWave()
  const said: string[] = []
  for (let i = 0; i < perSecond * 4; i++) {
    const at = i / perSecond
    const look = at < 2.5 ? scene(at) : {}
    const waved = ask({ hands: [], faces: [YOU], shape: 1, ...look }, at * 1_000)
    if (waved) said.push(waved)
  }
  return said
}
const lean = (at: number, perSecond = 2) => 0.1 * Math.sin(2 * Math.PI * perSecond * at)

test('a wave is seen, and then it goes once the hand is down', () => {
  assert.deepEqual(
    watch((at) => ({ hands: [hand({ lean: lean(at) })] })),
    ['seen', 'go'],
  )
  assert.deepEqual(
    watch((at) => ({ hands: [hand({ lean: lean(at, 1.2) })] })),
    ['seen', 'go'],
  )
  assert.deepEqual(
    watch((at) => ({ hands: [hand({ lean: lean(at) })] }), 8),
    ['seen', 'go'],
  )
})

test('a blurred picture now and then does not end it', () => {
  assert.deepEqual(
    watch((at) => ({ hands: Math.round(at * 15) % 6 === 0 ? [] : [hand({ lean: lean(at) })] })),
    ['seen', 'go'],
  )
})

test('one hand that is found twice is still one hand', () => {
  assert.deepEqual(
    watch((at) => ({ hands: [hand({ lean: lean(at) }), hand({ x: 0.32, lean: lean(at) })] })),
    ['seen', 'go'],
  )
})

const waves = (at: number) => [hand({ lean: lean(at) })]

test('nothing else starts it', () => {
  const others: Record<string, Scene> = {
    'a hand held still': () => ({ hands: [hand()] }),
    'a fist, or a cup': (at) => ({ hands: [hand({ lean: lean(at), isFist: true })] }),
    'going up and down': (at) => ({
      hands: [hand({ lean: lean(at), y: 0.5 + 0.2 * Math.sin(2 * Math.PI * 1.5 * at) })],
    }),
    'both hands, as in clapping without sound': (at) => ({
      hands: [hand({ lean: lean(at) }), hand({ x: 1.05, lean: lean(at) })],
    }),
    'somebody behind them': (at) => ({ hands: [hand({ x: 0.4, long: 0.1, lean: lean(at) / 3 })] }),
    'somebody far away': (at) => ({ hands: waves(at), faces: [{ ...YOU, width: 0.09 }] }),
    'looking at somebody else': (at) => ({ hands: waves(at), faces: [{ ...YOU, turned: 0.45 }] }),
    'nobody’s face': (at) => ({ hands: waves(at), faces: [] }),
    'one swing and back': (at) => ({ hands: [hand({ lean: at < 0.5 ? lean(at) : 0 })] }),
  }
  for (const [what, scene] of Object.entries(others)) assert.deepEqual(watch(scene), [], what)
})
