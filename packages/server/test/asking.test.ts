// What a question to OpenAI looks like, and what it costs. The rules are marked, so the next question doesn't pay for them again.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { z } from 'zod'
import { ask } from '../src/openai.ts'

const real = globalThis.fetch
afterEach(() => {
  globalThis.fetch = real
})
type Sent = { prompt_cache_options: unknown; input: { role: string; content: unknown }[] }

async function asked(usage: Record<string, unknown>) {
  const sent: Sent[] = [],
    costs: number[] = []
  globalThis.fetch = (async (_: unknown, { body }: { body: string }) => {
    sent.push(JSON.parse(body) as Sent)
    return Response.json({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: '{"says":"Hi"}' }] }],
      usage,
    })
  }) as unknown as typeof fetch
  await ask({
    model: 'gpt-6.2-sol',
    rules: 'The rules.',
    asked: 'ME HUNGRY',
    answer: z.object({ says: z.string() }),
    name: 'try',
    person: 'somebody',
    most: 100,
    signal: AbortSignal.timeout(5_000),
    cost: (micros) => costs.push(micros),
  })
  return { sent: sent[0]!, cost: costs[0]! }
}

test('the rules are kept for the next question, and what somebody signed is not', async () => {
  const { sent } = await asked({ input_tokens: 10, output_tokens: 10 })
  assert.deepEqual(sent.prompt_cache_options, { mode: 'explicit' })
  assert.deepEqual(sent.input[0], {
    role: 'developer',
    content: [{ type: 'input_text', text: 'The rules.', prompt_cache_breakpoint: { mode: 'explicit' } }],
  })
  assert.equal(sent.input[1]!.content, 'ME HUNGRY')
})

test('keeping them costs a quarter more once, and reading them again a twentieth', async () => {
  const first = await asked({
    input_tokens: 3_000,
    input_tokens_details: { cached_tokens: 0, cache_write_tokens: 2_000 },
    output_tokens: 0,
  })
  assert.equal(first.cost, 1_000 * 2 + 2_000 * 2.5)
  const next = await asked({ input_tokens: 3_000, input_tokens_details: { cached_tokens: 2_000 }, output_tokens: 0 })
  assert.equal(next.cost, 1_000 * 2 + 2_000 * 0.1)
})
