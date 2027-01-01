import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HOLD_UP_TO_MS, LEAVES_AFTER_MS, REREAD_WITHIN_MS } from '@kakite/core/cards/card'
import { approval, selection } from '../src/engine/leaves.ts'

// No browser, provider or camera. Drive the *same* clock as the two renderers.
function windowFor(t) {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 100 })
  globalThis.window = new EventTarget()
  globalThis.document = new EventTarget()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  const shown = [],
    requests = [],
    card = { id: 'dad', print: 'same', attempt: 0 }
  const control = approval((state) => shown.push(state)),
    leave = control.mount()
  t.after(() => {
    leave()
    delete navigator.onLine
    delete globalThis.document
    delete globalThis.window
  })
  const act = async (request) => {
    requests.push(request.do)
    return [{ ...card, stands: 'counting', attempt: 1 }]
  }
  const start = () => control.start([card], false, act)
  const review = (film) => control.check(selection([card]), 'send', { makeSure: () => film }, start)
  // Node advances Date to the end of each tick before the callbacks run.
  // Step through active time so only the explicit jump below simulates sleep.
  const advance = (ms) => {
    for (let left = ms; left > 0; left -= 20) t.mock.timers.tick(Math.min(left, 20))
  }
  return { review, control, requests, card, start, leave, current: () => shown.at(-1), advance }
}

test('a missing, late or displaced reread cannot start the clock, even for identical words', async (t) => {
  const { review, advance, current, requests, card, control } = windowFor(t)
  const film = Promise.withResolvers()
  review(film.promise)
  advance(REREAD_WITHIN_MS)
  assert.match(current().status, /not sure/)
  film.resolve('Send it.')
  await Promise.resolve()
  for (const other of [
    { ...card, id: 'twin' },
    { ...card, attempt: 2 },
  ]) {
    review(Promise.resolve('Send it.'))
    control.sync(selection([other]), [other])
    await Promise.resolve()
  }
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(requests, [])
})

test('hands up holds the remaining time through overlapping signs, then releases once', async (t) => {
  const { start, control, advance, requests, current } = windowFor(t)
  await start()
  advance(2_000)
  const one = control.hold(),
    two = control.hold(),
    left = current().left
  advance(4_000)
  one('What time is dinner?')
  advance(4_000)
  assert.equal(current().left, left)
  assert.equal(current().paused, true)
  two('What’s new in Gmail?')
  advance(left - 200)
  assert.deepEqual(requests, ['yes'])
  advance(LEAVES_AFTER_MS)
  assert.deepEqual(requests, ['yes', 'release'])
})

test('negative, ambiguous, lost, expired and suspended signs never resume the clock', async (t) => {
  const { start, control, advance, requests } = windowFor(t)
  for (const words of ['Stop', 'Wait', 'Don’t', 'Do not', 'No', 'I’ll send it to her', 'Delete it', undefined]) {
    await start()
    control.hold()(words)
    advance(LEAVES_AFTER_MS)
    assert.deepEqual(requests.splice(0), ['yes', 'stop'], words)
  }
  await start()
  const late = control.hold()
  advance(HOLD_UP_TO_MS + LEAVES_AFTER_MS)
  late('What time is dinner?')
  assert.deepEqual(requests.splice(0), ['yes', 'stop'])
  await start()
  t.mock.timers.setTime(Date.now() + LEAVES_AFTER_MS)
  advance(LEAVES_AFTER_MS)
  assert.deepEqual(requests, ['yes', 'stop'])
})

test('the window can close or lose its connection while the server is acknowledging', async (t) => {
  const { control, advance, card, leave } = windowFor(t)
  for (const cancel of [() => window.dispatchEvent(new Event('offline')), leave]) {
    const answer = Promise.withResolvers(),
      requests = []
    const pending = control.start([card], false, async (request) => {
      requests.push(request.do)
      return answer.promise
    })
    cancel()
    answer.resolve([{ ...card, attempt: 1 }])
    await pending
    advance(LEAVES_AFTER_MS)
    assert.deepEqual(requests, ['yes', 'stop'])
  }
})

test('a disagreement blocks release, the initial answer preserves the remaining seconds', async (t) => {
  const { control, start, advance, requests, current } = windowFor(t)
  await start()
  advance(2_000)
  control.gate('day')
  advance(8_000)
  assert.deepEqual(requests, ['yes'])
  assert.equal(current().status, 'Waiting for your answer')
  await control.answer('day', async () => true)
  control.gate('')
  advance(2_800)
  assert.deepEqual(requests, ['yes'])
  advance(500)
  assert.deepEqual(requests, ['yes', 'release'])
})
test('a signed send waits for the answer and expires without losing the question', async (t) => {
  const { control, advance, requests, review, current } = windowFor(t)
  control.gate('day')
  review(Promise.resolve('Send it.'))
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(current().status, 'Waiting for your answer')
  advance(HOLD_UP_TO_MS + 200)
  await control.answer('day', async () => true)
  control.gate('')
  advance(6_000)
  assert.deepEqual(requests, [])
})
test('a changed answer while counting starts a full window on the revised approval', async (t) => {
  const { control, start, advance, requests, card } = windowFor(t)
  await start()
  advance(4_000)
  control.gate('day')
  const old = { ...card, attempt: 1, stands: 'counting' }
  await control.revise(
    old,
    async () => ({ ...old, attempt: 2, print: 'Monday' }),
    () => {},
    [old],
  )
  await control.answer('day', async () => true)
  control.gate('')
  advance(4_800)
  assert.deepEqual(requests, ['yes'])
  advance(500)
  assert.deepEqual(requests, ['yes', 'release'])
})

test('a signed delete in progress can never be rebound to Send by a word choice', async (t) => {
  const { control, card, start, requests, advance } = windowFor(t)
  const film = Promise.withResolvers()
  let deleted = false
  control.gate('day')
  control.check(selection([card]), 'drop', { makeSure: () => film.promise }, () => {
    deleted = true
  })
  await control.answer('day', async () => {
    await control.revise(card, async () => ({ ...card, print: 'Monday', attempt: 1 }), start, [card])
    return true
  })
  control.gate('')
  film.resolve('Delete it.')
  await new Promise((resolve) => setImmediate(resolve))
  advance(8_000)
  assert.deepEqual(requests, [])
  assert.equal(deleted, false)
})
test('a stale answer never accepts the next question or releases while saving', async (t) => {
  const { control, advance, requests, start } = windowFor(t)
  await start()
  advance(4_800)
  control.gate('day')
  const work = Promise.withResolvers()
  const answer = control.answer('day', () => work.promise)
  advance(1_000)
  control.gate('name')
  work.resolve(true)
  await answer
  advance(6_000)
  assert.deepEqual(requests, ['yes'])
  assert.equal(await control.answer('day', async () => true), false)
  await control.answer('name', async () => false)
  assert.deepEqual(requests, ['yes', 'stop'])
})

test('editing, changing recipients or leaving cancels Send while another tab holds the question', async (t) => {
  const { control, start, advance, requests, card } = windowFor(t)
  const key = selection([card])
  control.gate('day')
  for (const cancel of [
    () => control.stop(),
    () => control.sync(selection([]), [card]),
    () => window.dispatchEvent(new Event('pagehide')),
    () => advance(HOLD_UP_TO_MS + 200),
  ]) {
    const lock = Promise.withResolvers()
    let pending
    const press = control.answer(
      'day',
      (signal) => {
        pending = signal
        return lock.promise
      },
      key,
    )
    assert.equal(control.busy(), true)
    cancel()
    assert.equal(pending.aborted, true)
    lock.resolve(true)
    if (await press) await start()
    advance(6_000)
    assert.deepEqual(requests, [])
  }
  assert.equal(await control.answer('day', async () => true, key), true)
  control.gate('time')
  await start()
  advance(6_000)
  assert.deepEqual(requests, ['yes'])
  await control.answer('time', async () => true)
  control.gate('')
  advance(6_000)
  assert.deepEqual(requests, ['yes', 'release'])
})
