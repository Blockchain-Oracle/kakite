// Something that was lost is tried again by itself: soon, then less often, and not for ever.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newAgain } from '../src/talk/again.ts'

test('it’s tried less and less often, and then it stops', ({ mock }) => {
  mock.timers.enable({ apis: ['setTimeout'] })
  let tries = 0
  const again = newAgain([0, 1_000], () => {
    tries += 1
    again.lost()
  })
  again.lost()
  mock.timers.tick(0)
  assert.equal(tries, 1)
  mock.timers.tick(999)
  assert.equal(tries, 1)
  mock.timers.tick(1)
  assert.equal(tries, 2)
  mock.timers.tick(100_000)
  assert.equal(tries, 2)
})

test('something was plugged in: it’s tried at once, however often it was before', ({ mock }) => {
  mock.timers.enable({ apis: ['setTimeout'] })
  let tries = 0
  const again = newAgain([0], () => {
    tries += 1
  })
  again.lost()
  mock.timers.tick(0)
  again.lost()
  mock.timers.tick(5_000)
  assert.equal(tries, 1)
  again.now()
  assert.equal(tries, 2)
})

test('it’s there again, so nothing that was planned happens any more', ({ mock }) => {
  mock.timers.enable({ apis: ['setTimeout'] })
  let tries = 0
  const again = newAgain([500], () => {
    tries += 1
  })
  again.lost()
  again.found()
  mock.timers.tick(5_000)
  assert.equal(tries, 0)
})
