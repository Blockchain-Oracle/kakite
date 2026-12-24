// Used by scripts/check-live.mjs to test the real proxy. Answers 404 without the server's secret.
import { createHash, timingSafeEqual } from 'node:crypto'
import { visitorAddress } from '@/server/address'

const digest = (value: string) => createHash('sha256').update(value).digest()

const allowed = (request: Request) => {
  const secret = process.env.PROBE_TOKEN
  return Boolean(secret) && timingSafeEqual(digest(request.headers.get('x-probe') ?? ''), digest(secret ?? ''))
}

export async function GET(request: Request, { params }: RouteContext<'/api/probe/[kind]'>) {
  if (!allowed(request)) return new Response(null, { status: 404 })
  const { kind } = await params
  if (kind === 'address')
    return Response.json({
      used: visitorAddress(request.headers),
      forwarded: request.headers.get('x-forwarded-for'),
    })
  if (kind !== 'stream') return new Response(null, { status: 404 })
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      for (let i = 0; i < 8; i++) {
        controller.enqueue(encoder.encode(`data: ${i} ${Date.now()}\n\n`))
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
      controller.close()
    },
  })
  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      'x-accel-buffering': 'no',
    },
  })
}

export async function POST(request: Request, { params }: RouteContext<'/api/probe/[kind]'>) {
  if (!allowed(request)) return new Response(null, { status: 404 })
  if ((await params).kind !== 'upload' || !request.body) return new Response(null, { status: 404 })
  const started = Date.now()
  const hash = createHash('sha256')
  let bytes = 0
  for await (const chunk of request.body) {
    bytes += chunk.byteLength
    hash.update(chunk)
  }
  return Response.json({ bytes, sha256: hash.digest('hex'), ms: Date.now() - started })
}
