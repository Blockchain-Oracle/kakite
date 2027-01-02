// What a page may load. Each page gets its own one-time word, so a script somebody sneaks in never runs.
import { env } from '@kakite/server/env'
import { NextResponse, type NextRequest } from 'next/server'
import { NONCE } from './server/nonce.ts'

const BUILDING = process.env.NODE_ENV === 'development'

/** Signing goes straight from the device to Sign-Speak. */
const SIGN_SPEAK = 'https://api.sign-speak.com'

const rules = (nonce: string) =>
  [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${BUILDING ? ` 'unsafe-eval'` : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data:`,
    `media-src 'self' blob:`,
    `connect-src 'self' ${new URL(env.liveAddress).origin} ${SIGN_SPEAK}${BUILDING ? ' ws:' : ''}`,
    // It looks for hands, on your own device.
    `worker-src 'self' blob:`,
    // A file they made goes to the printer from a frame nobody sees.
    `frame-src blob:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ].join('; ')

export function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID(),
    policy = rules(nonce)
  const headers = new Headers(request.headers)
  headers.set(NONCE, nonce)
  headers.set('content-security-policy', policy)
  const answer = NextResponse.next({ request: { headers } })
  answer.headers.set('content-security-policy', policy)
  return answer
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|hands/|papers/|mac/|favicon.ico).*)',
      missing: [{ type: 'header', key: 'next-router-prefetch' }],
    },
  ],
}
