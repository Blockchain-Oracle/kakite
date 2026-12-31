// The engine is made on our server too, where there's no page, and nothing in it may need one before it begins.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newEngine } from '../src/engine/engine.ts'

test('it can be made where there is no page, and two of them know nothing of each other', () => {
  const one = newEngine(),
    other = newEngine()
  assert.equal(one.isReady.now(), false)
  one.camera.change({ yes: true })
  assert.equal(one.camera.now().yes, true)
  assert.ok(!other.camera.now().yes, 'the next person on our server got this camera')
})
