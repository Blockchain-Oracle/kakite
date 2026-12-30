import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HOLD_UP_TO_MS, LEAVES_AFTER_MS, REREAD_WITHIN_MS } from '@kakite/core/cards'
import { approval, selection } from '../src/frame/approval.ts'

// No browser, provider or camera. Drive the *same* clock as the two renderers.
function windowFor(t) {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 100 })
  globalThis.window = new EventTarget()
  globalThis.document = new EventTarget()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  const shown = [], requests = [], card = { id: 'dad', print: 'same', attempt: 0 }
  const control = approval(state => shown.push(state)), leave = control.mount()
  t.after(() => { leave(); delete navigator.onLine; delete globalThis.document; delete globalThis.window })
  const act = async request => {
    requests.push(request.do)
    return [{ ...card, stands: 'counting', attempt: 1 }]
  }
  const start = () => control.start([card], false, act)
  const review = film => control.check(selection([card]), 'send', { makeSure: () => film }, start)
  // Node advances Date to the end of each tick before the callbacks run.
  // Step through active time so only the explicit jump below simulates sleep.
  const advance = ms => { for (let left = ms; left > 0; left -= 20) t.mock.timers.tick(Math.min(left, 20)) }
  return { review, control, requests, card, start, leave, current: () => shown.at(-1), advance }
}

test('a missing, late or displaced reread cannot start the clock, even for identical words', async t => {
  const { review, advance, current, requests, card, control } = windowFor(t)
  const film = Promise.withResolvers()
  review(film.promise)
  advance(REREAD_WITHIN_MS)
  assert.match(current().status, /not sure/)
  film.resolve('Send it.')
  await Promise.resolve()
  for (const other of [{ ...card, id: 'twin' }, { ...card, attempt: 2 }]) {
    review(Promise.resolve('Send it.'))
    control.sync(selection([other]), [other])
    await Promise.resolve()
  }
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(requests, [])
})

test('hands up holds the remaining time through overlapping signs, then releases once', async t => {
  const { start, control, advance, requests, current } = windowFor(t)
  await start()
  advance(2_000)
  const one = control.hold(), two = control.hold(), left = current().left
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

test('negative, ambiguous, lost, expired and suspended signs never resume the clock', async t => {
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

test('the window can close or lose its connection while the server is acknowledging', async t => {
  const { control, advance, card, leave } = windowFor(t)
  for (const cancel of [() => window.dispatchEvent(new Event('offline')), leave]) {
    const answer = Promise.withResolvers(), requests = []
    const pending = control.start([card], false, async request => { requests.push(request.do); return answer.promise })
    cancel()
    answer.resolve([{ ...card, attempt: 1 }])
    await pending
    advance(LEAVES_AFTER_MS)
    assert.deepEqual(requests, ['yes', 'stop'])
  }
})
