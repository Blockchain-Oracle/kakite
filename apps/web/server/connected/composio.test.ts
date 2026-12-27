import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AppError, openComposio } from './composio.ts'

const HOME = 'https://apps.example'
const answers = (status: number, body: unknown) => openComposio('a key', { home: HOME, ask: async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) })
const run = (status: number, body: unknown, weight: 'look' | 'change') =>
  answers(status, body)
    .run('session', { slug: 'APP_DO', weight }, {})
    .then(
      () => 'done',
      (error: unknown) => (error instanceof AppError ? error.why : 'something else'),
    )

test('only a clear no means that nothing happened', async (t) => {
  t.mock.method(console, 'error', () => {})
  assert.equal(await run(200, { data: { id: 1 } }, 'change'), 'done')
  // It said something we can't read, or that something went wrong and not what.
  assert.equal(await run(200, { odd: true }, 'change'), 'unsure')
  assert.equal(await run(200, { data: {}, error: 'It broke' }, 'change'), 'unsure')
  assert.equal(await run(502, {}, 'change'), 'unsure')
  assert.equal(await run(200, { data: { status_code: 422 }, error: 'No such person' }, 'change'), 'failed')
  assert.equal(await run(200, { data: { ok: false, error: 'channel_not_found' } }, 'change'), 'failed')
  // Looking changes nothing, so there's nothing to be unsure about.
  assert.equal(await run(200, { odd: true }, 'look'), 'failed')
})
