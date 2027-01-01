// While we build, no question reaches OpenAI: it's answered from what OpenAI said before, kept in .data/openai. scripts/dev.sh loads this before everything else.
//   node scripts/kept-openai.mjs                    what's kept, what's missing, and what asking for the missing ones could cost at most
//   PAID=0.50 pnpm dev                              asks OpenAI for what isn't kept, keeps it, and stops before it goes over 50 cents. It's real money: only after a yes.
// It isn't part of the finished build. An answer comes from the same question, or from the same question under older rules, or from by-hand.json. The header `x-kept` says which.
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HOST = 'api.openai.com',
  HOME = process.env.KEPT_OPENAI ?? fileURLToPath(new URL('../.data/openai/', import.meta.url))
const [ANSWERS, OLDER, MISSING] = ['answers', 'older', 'missing'].map((name) => join(HOME, name)),
  PAID_FOR = join(HOME, 'paid.jsonl'),
  BY_HAND = join(HOME, 'by-hand.json')
/** A letter is never more than a token, but a third of one is what it comes to in English. */
const LETTERS_A_TOKEN = 3,
  A_MILLION = 1e6
/** From the price page, 28 December 2026: a box to work in, for 20 minutes. */
const A_BOX_DOLLARS = 0.03
/** From the price page, 1 January 2027, and how our sound comes: two bytes a number, 16,000 numbers a second. */
const A_MINUTE_HEARD_DOLLARS = 0.0045,
  BYTES_A_MINUTE = 2 * 16_000 * 60

const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined)
const write = (folder, name, what) => {
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, `${name}.json`), JSON.stringify(what))
}
const mark = (what) => createHash('sha256').update(JSON.stringify(what)).digest('hex').slice(0, 24)
/** What people said to each other. It's only kept when a trial with made-up talks asks for it: KEPT_TALKS=true. */
const isPrivate = (body) => (body?.sound || body?.text?.format?.name === 'agreed') && process.env.KEPT_TALKS !== 'true'
/** A sentence to hear. Its sound is never written down: this says which one it is, and how long. */
async function soundOf(form) {
  const bytes = Buffer.from(await form.get('file').arrayBuffer())
  return {
    model: form.get('model'),
    sound: createHash('sha256').update(bytes).digest('hex').slice(0, 24),
    bytes: bytes.length,
  }
}
/** These are different every time, and say nothing about the question. */
const same = (words) =>
  words
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '#')
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d[\d:.]*Z?/g, '@')

/** The question as it is, and the question without our own rules in it. */
function marksOf(method, path, body) {
  if (!body) return { exact: mark([method, path]) }
  const { safety_identifier: _, prompt_cache_key: __, prompt_cache_options: ___, ...question } = body,
    format = question.text?.format?.name
  const theirs = Array.isArray(question.input)
    ? question.input.filter(({ role }) => role !== 'developer')
    : question.input
  return {
    exact: mark([method, path, same(JSON.stringify(question))]),
    older: question.input && mark([path, format ?? 'none', same(JSON.stringify(theirs))]),
  }
}

/** What the answer needs and nobody wrote down by hand: nothing. */
function empty(shape) {
  if (shape.enum) return shape.enum[0]
  const [type] = [
    shape.type ?? (shape.anyOf?.some((one) => one.type === 'null') ? 'null' : shape.anyOf?.[0]?.type),
  ].flat()
  if (type === 'object')
    return Object.fromEntries(Object.entries(shape.properties ?? {}).map(([name, one]) => [name, empty(one)]))
  return { array: [], string: '', boolean: false, integer: 0, number: 0 }[type] ?? null
}
const said = (content) =>
  typeof content === 'string' ? content : content?.find?.(({ type }) => type === 'input_text')?.text
const handMade = (output) => ({
  status: 200,
  type: 'application/json',
  body: JSON.stringify({ status: 'completed', usage: { input_tokens: 0, output_tokens: 0 }, output }),
})
/** A job goes on in rounds: each one is what the brain gives back, and the next comes when everything it called for has been answered. `ends` is how their newest words end, and `has` what was said before that. */
function roundByHand({ input, tools }) {
  if (!tools || !Array.isArray(input)) return
  const at = input.findLastIndex(({ role }) => role === 'user'),
    words = said(input[at]?.content),
    found =
      words &&
      (read(BY_HAND) ?? []).findLast(
        (one) =>
          one.name === 'job' &&
          words.endsWith(one.ends) &&
          (!one.has || JSON.stringify(input.filter(({ role }) => role)).includes(one.has)),
      )
  let left = input.slice(at + 1).filter(({ type }) => type === 'function_call').length
  const round = found?.rounds.find((output) => {
    if (!left) return true
    left -= output.filter(({ type }) => type === 'function_call').length
    return false
  })
  return (
    round &&
    handMade(round.map((one) => (one.type === 'function_call' ? { ...one, call_id: `call_${mark([at, one])}` } : one)))
  )
}
/** Written by hand, or found again in old notes: `ends` is how the question ends, `answer` is as much of it as is known. */
function byHand(body) {
  if (body?.sound) {
    const heard = (read(BY_HAND) ?? []).findLast(
      ({ name, sound }) => name === 'heard' && (!sound || sound === body.sound),
    )
    return heard && { status: 200, type: 'application/json', body: JSON.stringify(heard.answer) }
  }
  const { name, schema } = body?.text?.format ?? {},
    words = said(body?.input?.at?.(-1)?.content)
  if (!schema) return body && roundByHand(body)
  if (!words) return
  const found = (read(BY_HAND) ?? [])
    .filter(
      (one) =>
        one.name === name &&
        words.endsWith(one.ends) &&
        Object.entries(one.answer).every(([field, is]) => {
          const its = schema.properties[field]
          return its && (!its.enum || its.enum.includes(is))
        }),
    )
    .toSorted((a, b) => b.ends.length - a.ends.length)[0]
  if (!found) return
  return handMade([
    {
      type: 'message',
      role: 'assistant',
      content: [{ type: 'output_text', text: JSON.stringify({ ...empty(schema), ...found.answer }) }],
    },
  ])
}

const asAnswer = ({ status, type, body, base64 }, how) =>
  new Response(base64 ? Buffer.from(base64, 'base64') : body, {
    status,
    headers: { 'content-type': type, 'x-kept': how },
  })
const refused = (code) => Response.json({ error: { code, type: 'kept_answers_only' } }, { status: 404 })
const most = async ({ model, max_output_tokens: written = 0, input, bytes }) => {
  if (bytes) return (bytes / BYTES_A_MINUTE) * A_MINUTE_HEARD_DOLLARS
  const { PRICES } = await import('../packages/server/src/openai.ts'),
    price = PRICES[model]
  if (!price) throw new Error(`no price for ${model}`)
  return ((JSON.stringify(input).length / LETTERS_A_TOKEN) * price.read + written * price.written) / A_MILLION
}

function shut() {
  if (globalThis.fetch.isKept) return
  const real = globalThis.fetch,
    key = process.env.OPENAI_API_KEY,
    limit = Number(process.env.PAID ?? 0)
  if (!(limit >= 0)) throw new Error('PAID is how many dollars it may cost, such as PAID=0.50')
  // Whatever goes round this door has no key.
  if (key) process.env.OPENAI_API_KEY = 'kept-answers-only'
  let spent = 0
  globalThis.fetch = async (to, how = {}) => {
    const request = to instanceof Request ? to : undefined,
      url = new URL(request?.url ?? String(to))
    if (url.hostname !== HOST) return real(to, how)
    const method = (how.method ?? request?.method ?? 'GET').toUpperCase(),
      sent = how.body ?? (request && method !== 'GET' ? await request.clone().text() : undefined)
    const ask = () => {
      const headers = new Headers(how.headers ?? request?.headers)
      headers.set('authorization', `Bearer ${key}`)
      return real(url, { ...how, method, headers, ...(sent !== undefined && { body: sent }) })
    }
    // Costs nothing, and says if the key is any good.
    if (method === 'GET' && url.pathname === '/v1/models') return ask()
    const body =
        sent instanceof FormData ? await soundOf(sent) : typeof sent === 'string' ? JSON.parse(sent) : undefined,
      { exact, older } = marksOf(method, url.pathname, body)
    const kept = read(join(ANSWERS, `${exact}.json`))
    if (kept) return asAnswer(kept, 'same question')
    if (limit) {
      const dear = body?.model ? await most(body) : url.pathname === '/v1/containers' ? A_BOX_DOLLARS : 0
      if (spent + dear > limit) return refused('paid-limit-reached')
      spent += dear
      const got = await ask()
      if (!got.ok) {
        spent -= dear
        return got
      }
      const type = got.headers.get('content-type') ?? '',
        isText = /json|text/.test(type),
        bytes = Buffer.from(await got.arrayBuffer())
      const answer = {
        status: got.status,
        type,
        ...(isText ? { body: bytes.toString('utf8') } : { base64: bytes.toString('base64') }),
      }
      if (!isPrivate(body)) {
        write(ANSWERS, exact, answer)
        if (older) write(OLDER, older, { exact })
      }
      if (dear)
        appendFileSync(
          PAID_FOR,
          `${JSON.stringify({ at: new Date().toISOString(), most: dear, usage: isText ? JSON.parse(answer.body).usage : undefined, model: body?.model })}\n`,
        )
      return asAnswer(answer, 'just paid for')
    }
    const before = older && read(join(OLDER, `${older}.json`)),
      again = before && read(join(ANSWERS, `${before.exact}.json`))
    if (again) return asAnswer(again, 'older rules')
    const written = byHand(body)
    if (written) return asAnswer(written, 'by hand')
    if (body?.model && !isPrivate(body)) write(MISSING, older ?? exact, { at: new Date().toISOString(), body })
    return refused('not-kept')
  }
  globalThis.fetch.isKept = true
}

const allIn = (folder) => (existsSync(folder) ? readdirSync(folder) : [])
async function says() {
  const waiting = allIn(MISSING).map((name) => read(join(MISSING, name)).body),
    costs = await Promise.all(waiting.map(most))
  console.log(
    `${allIn(ANSWERS).length} answers kept, ${(read(BY_HAND) ?? []).length} by hand. ${waiting.length} questions had no answer: asking them once costs ${costs.reduce((sum, one) => sum + one, 0).toFixed(2)} dollars at most.`,
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await says()
else shut()
