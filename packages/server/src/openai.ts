// Every question our server puts to OpenAI. What was asked and answered is never written down anywhere.
import { createHash } from 'node:crypto'
import { MICROS_IN_A_DOLLAR } from '@kakite/core/limits'
import { Fault } from '@kakite/core/faults'
import { z } from 'zod'
import { env } from './env.ts'

/** Dollars for a million tokens. From developers.openai.com/api/docs/pricing, 29 December 2026. */
export const PRICES = {
  'gpt-6.2-sol': { read: 2, readAgain: 0.1, written: 10 },
  'gpt-6.1-terra': { read: 1, readAgain: 0.05, written: 5 },
  'gpt-6-luna': { read: 0.1, readAgain: 0.01, written: 0.5 },
} as const
export type Model = keyof typeof PRICES
const A_MILLION = 1e6
/** What OpenAI keeps for the next question costs this much more to read the first time: developers.openai.com/api/docs/guides/prompt-caching, 31 December 2026. */
const KEEPING = 1.25
const TRIES = 2,
  TRY_AGAIN_MS = 600
/** These don't get better by asking again. */
const OUT_OF_MONEY = ['insufficient_quota', 'credit_balance_exhausted', 'billing_hard_limit_reached']

type Question<T extends z.ZodType> = {
  model: Model
  rules: string
  asked: string
  /** A picture that goes along, as a data address. */ picture?: string | undefined
  answer: T
  name: string
  person: string
  most: number
  signal: AbortSignal
  /** Told what it cost, in millionths of a dollar, also when the answer was no good. */ cost: (micros: number) => void
}

const Answer = z.object({
  status: z.string(),
  output: z.array(
    z.object({ content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional() }),
  ),
  usage: z.object({
    input_tokens: z.number(),
    input_tokens_details: z.object({ cached_tokens: z.number(), cache_write_tokens: z.number().default(0) }).optional(),
    output_tokens: z.number(),
  }),
})
const Problem = z.object({ error: z.object({ code: z.string().nullish(), type: z.string().nullish() }) })
/** For whoever runs Kakite: a number and OpenAI's own word for it, never more. */
export const said = (code: string, cause?: unknown) => Object.assign(new Error('OpenAI said no', { cause }), { code })

/** It tells OpenAI that two questions come from the same person, and nothing about who that is. So one bad guest can't close the door for everybody. */
const nameless = (person: string) => createHash('sha256').update(`kakite ${person}`).digest('hex').slice(0, 32)

const costOf = (
  model: Model,
  { input_tokens: read, input_tokens_details: again, output_tokens: written }: z.infer<typeof Answer>['usage'],
) => {
  const price = PRICES[model],
    before = again?.cached_tokens ?? 0,
    kept = again?.cache_write_tokens ?? 0
  return Math.ceil(
    (((read - before - kept) * price.read +
      kept * price.read * KEEPING +
      before * price.readAgain +
      written * price.written) /
      A_MILLION) *
      MICROS_IN_A_DOLLAR,
  )
}

/** The most one question can cost, to hold while it's being answered. A letter is never more than one token, so this is always enough. */
export const atMost = (model: Model, letters: number, written: number) =>
  costOf(model, {
    input_tokens: letters,
    input_tokens_details: { cached_tokens: 0, cache_write_tokens: letters },
    output_tokens: written,
  })

/** A picture is paid for by the little squares it's cut into. */
const SQUARE = 32,
  TOKENS_A_SQUARE = 1.2
/** How big it says itself that it is, and not what somebody says about it. A JPEG has that after one of these marks. */
export function sizeOf(picture: string) {
  const all = Buffer.from(picture.slice(picture.indexOf(',') + 1), 'base64')
  for (let at = 2; at + 9 < all.length && all[at] === 0xff;) {
    const mark = all[at + 1]!
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark))
      return { width: all.readUInt16BE(at + 7), height: all.readUInt16BE(at + 5) }
    at += 2 + all.readUInt16BE(at + 2)
  }
  throw new Fault('not-understood')
}
export const tokensOf = ({ width, height }: { width: number; height: number }) =>
  Math.ceil(Math.ceil(width / SQUARE) * Math.ceil(height / SQUARE) * TOKENS_A_SQUARE)

const ADDRESS = 'https://api.openai.com/v1'
export const send = async (body: string | FormData, signal: AbortSignal, left = TRIES): Promise<Response> => {
  const isForm = typeof body !== 'string'
  const got = await fetch(`${ADDRESS}/${isForm ? 'audio/transcriptions' : 'responses'}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.openai}`, ...(!isForm && { 'content-type': 'application/json' }) },
    body,
    signal,
  }).catch((cause: unknown) => {
    throw new Fault('openai-down', said(cause instanceof Error ? cause.name : 'no answer', cause))
  })
  if (got.ok) return got
  const { code, type } = Problem.safeParse(await got.json().catch(() => undefined)).data?.error ?? {},
    why = code ?? type ?? 'none'
  if (left > 1 && (got.status === 429 || got.status >= 500) && !OUT_OF_MONEY.includes(why)) {
    await new Promise((done) => {
      setTimeout(done, TRY_AGAIN_MS)
    })
    return send(body, signal, left - 1)
  }
  throw new Fault('openai-down', said(`${got.status} ${why}`))
}

/** One question, one answer in the shape that was asked for. */
export async function ask<T extends z.ZodType>({
  model,
  rules,
  asked,
  picture,
  answer,
  name,
  person,
  most,
  signal,
  cost,
}: Question<T>): Promise<z.infer<T>> {
  const { $schema: _, ...schema } = z.toJSONSchema(answer)
  const body = JSON.stringify({
    model,
    store: false,
    max_output_tokens: most,
    reasoning: { effort: 'low' },
    safety_identifier: nameless(person),
    // The rules are the same for everybody and every question. So they're kept up to this mark, and what somebody signed isn't.
    prompt_cache_options: { mode: 'explicit' },
    input: [
      {
        role: 'developer',
        content: [{ type: 'input_text', text: rules, prompt_cache_breakpoint: { mode: 'explicit' } }],
      },
      {
        role: 'user',
        content: picture
          ? [
              { type: 'input_text', text: asked },
              { type: 'input_image', image_url: picture, detail: 'original' },
            ]
          : asked,
      },
    ],
    text: { format: { type: 'json_schema', name, strict: true, schema } },
  })
  const whole = Answer.safeParse(await (await send(body, signal)).json().catch(() => undefined))
  if (!whole.success) throw new Fault('openai-down', said('unexpected answer'))
  cost(costOf(model, whole.data.usage))
  const text = whole.data.output
    .flatMap(({ content = [] }) => content.flatMap((part) => (part.type === 'output_text' ? [part.text ?? ''] : [])))
    .join('')
  // Refused, or stopped halfway. It was paid for all the same.
  const found = whole.data.status === 'completed' && text ? answer.safeParse(JSON.parse(text)) : undefined
  if (!found?.success) throw new Fault('not-written', said(whole.data.status))
  return found.data
}

/* ---------- a job: it thinks, asks for something to be done, hears what came of it, and thinks again ---------- */

/** One thing that was said, thought, asked for or found out, as OpenAI writes it. We send all of them along again each time, because it keeps nothing. */
export type Item = Record<string, unknown> & { type?: string }
export type Tool = Record<string, unknown> & { type: string }
/** Looking something up on the web. From the price page, 28 December 2026: 10 dollars for a thousand. */
const A_SEARCH_MICROS = 10_000
/** Tokens, on a good day. */
const WRITES_A_SECOND = 100
const Round = z.object({
  status: z.string(),
  output: z.array(z.looseObject({ type: z.string() })),
  usage: Answer.shape.usage,
})

export async function think({
  model,
  input,
  tools,
  person,
  most,
  signal,
  cost,
  shape,
}: {
  model: Model
  input: Item[]
  tools: Tool[]
  person: string
  most: number
  signal: AbortSignal
  cost: (micros: number) => void
  /** What its last words have to look like, when our own code reads them. */ shape?: {
    name: string
    schema: Record<string, unknown>
  }
}): Promise<Item[]> {
  const body = JSON.stringify({
    model,
    store: false,
    include: ['reasoning.encrypted_content'],
    reasoning: { effort: 'low' },
    max_output_tokens: most,
    safety_identifier: nameless(person),
    prompt_cache_key: nameless(person),
    input,
    tools,
    ...(shape && { text: { format: { type: 'json_schema', strict: true, ...shape } } }),
  })
  const began = Date.now(),
    whole = await send(body, signal)
      .then(async (got) =>
        Round.safeParse(
          await got.json().catch((error: unknown) => {
            if (signal.aborted) throw error
            return undefined
          }),
        ),
      )
      .catch((error: unknown) => {
        // Broken off halfway, nobody says what it cost. So it's counted as what can have been written by then.
        if (signal.aborted)
          cost(atMost(model, 0, Math.min(most, Math.ceil(((Date.now() - began) / 1_000) * WRITES_A_SECOND))))
        throw error
      })
  if (!whole.success) throw new Fault('openai-down', said('unexpected answer'))
  const { status, output, usage } = whole.data
  cost(costOf(model, usage) + A_SEARCH_MICROS * output.filter(({ type }) => type === 'web_search_call').length)
  if (status !== 'completed') throw new Fault('openai-down', said(status))
  return output
}
