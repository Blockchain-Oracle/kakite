// A pretend clock for the tests: a second goes by in no time, and every timer on the way runs in its order.
// Whoever imports this has it in each test of the file. Nothing in a test ever really waits.
import { afterEach, beforeEach, mock } from 'node:test'

/** Small enough that two timers that belong one after the other don't run at once. */
const STEP_MS = 5
let at = 0

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] })
  mock.method(performance, 'now', () => at)
})
afterEach(() => {
  mock.timers.reset()
  mock.restoreAll()
})

/** Everything that was only waiting for a promise gets its turn. */
const settles = () =>
  new Promise<void>((done) => {
    setImmediate(done)
  })

/** Time goes by. */
export async function passes(ms: number) {
  await settles()
  for (let left = ms; left > 0; left -= STEP_MS) {
    const step = Math.min(STEP_MS, left)
    at += step
    mock.timers.tick(step)
    await settles()
  }
}
