// What a page may load. Each page gets its own one-time word, so a script somebody sneaks in never runs.
import { env } from '@kakite/server/env'
import { NextResponse, type NextRequest } from 'next/server'
import { NONCE } from './server/nonce.ts'

const BUILDING = process.env.NODE_ENV === 'development'

const rules = (nonce: string) => [
  `default-src 'self'`,
  `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${BUILDING ? ` 'unsafe-eval'` : ''}`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' blob: data:`,
  `media-src 'self' blob:`,
  `connect-src 'self' ${new URL(env.liveAddress).origin}${BUILDING ? ' ws:' : ''}`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `frame-ancestors 'none'`,
].join('; ')

export function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID(), policy = rules(nonce)
  const headers = new Headers(request.headers)
  headers.set(NONCE, nonce)
  headers.set('content-security-policy', policy)
  const answer = NextResponse.next({ request: { headers } })
  answer.headers.set('content-security-policy', policy)
  return answer
}

export const config = { matcher: [{ source: '/((?!api|_next/static|_next/image|favicon.ico).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }] }] }
