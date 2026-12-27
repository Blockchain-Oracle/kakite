import 'server-only'
import { unstable_rethrow } from 'next/navigation'
import { after } from 'next/server'
import { type Failure, SigningError } from '@app/core/signing/contract'
import { type Who, isFromElsewhere, whoIs } from './access'
import { lookAtAccount } from './account'

const STATUS: Record<Failure, number> = {
  'not-allowed': 403,
  'your-day-used': 429,
  'day-used': 429,
  busy: 503,
  'no-credit': 402,
  'bad-video': 422,
  'too-long': 413,
  'clip-gone': 410,
  offline: 502,
  'too-slow': 504,
  unknown: 500,
}

export const NO_STORE = { 'cache-control': 'no-store' }

type Refuse = (failure: Failure) => Response

/** Who is asking, and one short reason of our own for whatever goes wrong. */
async function answer(request: Request, work: (who: Who, headers: Headers) => Promise<Response>) {
  const headers = new Headers(NO_STORE)
  const refuse: Refuse = (failure) => Response.json({ failure }, { status: STATUS[failure], headers })
  try {
    if (isFromElsewhere(request)) throw new SigningError('not-allowed')
    const { who, cookie } = whoIs(request)
    if (cookie) headers.append('set-cookie', cookie)
    after(lookAtAccount)
    return await work(who, headers)
  } catch (error) {
    // While building, Next stops a route this way when it needs a visitor.
    unstable_rethrow(error)
    return refuse(reasonOf(error))
  }
}

function reasonOf(error: unknown): Failure {
  if (error instanceof SigningError) return error.failure
  console.error('route failed:', error instanceof Error ? error.name : 'unknown')
  return 'unknown'
}

/** Runs one of our routes for whoever is asking. */
export const reply = (request: Request, work: (who: Who, headers: Headers) => Promise<unknown>, status = 200) =>
  answer(request, async (who, headers) => Response.json(await work(who, headers), { status, headers }))

/** Passes a file on, piece by piece, without keeping it. */
export const replyWithFile = (request: Request, type: string, work: (who: Who) => Promise<Response>) =>
  answer(request, async (who, headers) => {
    const file = await work(who)
    headers.set('content-type', type)
    const length = file.headers.get('content-length')
    if (length) headers.set('content-length', length)
    return new Response(file.body, { headers })
  })

const asLine = (part: object) => new TextEncoder().encode(`${JSON.stringify(part)}\n`)

/** The same, for an answer that grows. One line of JSON each time it does. */
export const replyInParts = (request: Request, work: (who: Who) => Promise<AsyncGenerator<object>>) =>
  answer(request, async (who, headers) => {
    const parts = await work(who)
    // The first part is waited for, so a refusal still comes with its own status.
    const first = await parts.next()
    headers.set('content-type', 'application/x-ndjson')
    // Our proxy would otherwise save it up.
    headers.set('x-accel-buffering', 'no')
    const body = new ReadableStream<Uint8Array>({
      start: (line) => {
        if (!first.done) line.enqueue(asLine(first.value))
      },
      pull: async (line) => {
        try {
          const next = await parts.next()
          if (next.done) line.close()
          else line.enqueue(asLine(next.value))
        } catch (error) {
          line.enqueue(asLine({ text: '', failure: reasonOf(error) }))
          line.close()
        }
      },
      cancel: async () => void (await parts.return(undefined)),
    })
    return new Response(body, { headers })
  })
