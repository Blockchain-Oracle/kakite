// Passes our screens' requests on to our server. The app does it and not the page, so the visitor's pass stays out of
// the page's reach and the server never has to let other sites in.
import { app, net, protocol } from 'electron'
import { API_SCHEME, SERVER } from '@app/core/constants/origins'
import { isOurs } from './origin'

export const server = app.isPackaged ? SERVER : (process.env.KAKITE_SERVER ?? SERVER)
const PASSED_BACK = ['content-type', 'content-length', 'retry-after']

const allowed = (origin: string) => ({
  'access-control-allow-origin': origin,
  'access-control-allow-methods': 'GET, POST, PUT, DELETE',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
})

export function answerForServer() {
  protocol.handle(API_SCHEME, async (request) => {
    // Electron sets who asked. The page can't change it, and it's missing from the types.
    const { initiatorOrigin: from } = request as Request & { initiatorOrigin?: string }
    const { pathname, search } = new URL(request.url)
    if (!from || !isOurs(from) || !pathname.startsWith('/api/')) return new Response(null, { status: 403 })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: allowed(from) })
    const type = request.headers.get('content-type')
    try {
      const answer = await net.fetch(`${server}${pathname}${search}`, {
        method: request.method,
        headers: type ? { 'content-type': type } : {},
        body: request.body,
        credentials: 'include',
        cache: 'no-store',
        signal: request.signal,
        ...(request.body ? { duplex: 'half' } : {}),
      })
      const headers = new Headers(allowed(from))
      for (const name of PASSED_BACK) {
        const value = answer.headers.get(name)
        if (value) headers.set(name, value)
      }
      return new Response(answer.body, { status: answer.status, headers })
    } catch {
      return Response.error()
    }
  })
}
