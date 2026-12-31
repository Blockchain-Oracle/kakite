// Everything that's drawn hears of a change through this, in two windows at once. One that hears too little stands still, and one that hears too much draws for ever.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newState, newStore } from '../src/store.ts'

test('whoever listens is told, and not any more after they’ve stopped', () => {
  const store = newStore(1)
  let told = 0
  const stop = store.hear(() => told++)
  store.set(2)
  assert.deepEqual([store.now(), told], [2, 1])
  stop()
  store.set(3)
  assert.deepEqual([store.now(), told], [3, 1])
})

test('the same again is no change', () => {
  const store = newState({ words: 'Hi', isBusy: false })
  let told = 0
  store.hear(() => told++)
  store.change({ words: 'Hi' })
  store.change({ isBusy: false, words: 'Hi' })
  assert.equal(told, 0)
  store.change({ words: 'Hi Mom' })
  assert.deepEqual([store.now(), told], [{ words: 'Hi Mom', isBusy: false }, 1])
})

test('a window that closes takes its parts with it, and the one beside it is still told', () => {
  const store = newStore(1)
  const told: string[] = []
  const stopSecond = { now: () => {} }
  store.hear(() => {
    told.push('first')
    stopSecond.now()
  })
  stopSecond.now = store.hear(() => told.push('second'))
  store.hear(() => told.push('third'))
  store.set(2)
  assert.deepEqual(told, ['first', 'third'])
})
