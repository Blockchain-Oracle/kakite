// Our server, pretended inside the page. Nothing leaves it. What it doesn't know is said in `missing`, and never made up.
import type { Facts } from './facts.ts'

const json = (what: unknown, status = 200) =>
  new Response(JSON.stringify(what), { status, headers: { 'content-type': 'application/json' } })

/** `live` says "there's something new" on every open line. */
export function pretendServer(facts: Facts, missing: string[]) {
  let now = facts,
    n = 1_000
  const lines = new Set<EventTarget>()
  const news = () => ({
    person: now.person?.id,
    n,
    more: false,
    things: now.things,
    cards: now.cards,
    jobs: now.jobs,
    apps: now.apps,
    files: now.files,
  })
  const answers: Record<string, () => unknown> = {
    'GET /api/me': () => ({ person: now.person, ways: { google: true, apple: true }, runs: true }),
    'GET /api/things': news,
    'POST /api/things': news,
    'POST /api/cards': news,
    'POST /api/jobs': news,
    'GET /api/me/devices': () => [],
    'GET /api/shared': () => [],
    'GET /api/signing': () => ({ seconds: 36_000 }),
    'GET /api/apps/calendar': () => ({ events: [] }),
    'GET /api/live': () => ({ address: 'ws://pretend', pass: '' }),
    'POST /api/live': () => ({ address: 'ws://pretend', pass: '' }),
  }
  const real = window.fetch
  window.fetch = async (to, how) => {
    const { pathname } = new URL(to instanceof Request ? to.url : to, location.href),
      asked = `${how?.method ?? 'GET'} ${pathname}`
    if (!pathname.startsWith('/api/')) return real(to, how)
    if (now.offline) throw new TypeError('Failed to fetch')
    if (asked in now.server) return json(now.server[asked])
    const answer = answers[asked]
    if (answer) return json(answer())
    missing.push(asked)
    return json({ code: 'unknown' }, 503)
  }
  const Real = window.WebSocket
  /** An open line on which nobody says anything, until something is new. */
  class Line extends EventTarget {
    readyState = 1
    constructor() {
      super()
      lines.add(this)
      setTimeout(() => this.dispatchEvent(new Event('open')))
    }
    send() {}
    close() {
      lines.delete(this)
      this.dispatchEvent(new CloseEvent('close'))
    }
  }
  window.WebSocket = new Proxy(Real, {
    construct: (_, [address, how]: [string, string?]) =>
      String(address).includes('pretend') ? (new Line() as unknown as WebSocket) : new Real(address, how),
  })
  return (change: Partial<Facts>) => {
    now = { ...now, ...change }
    n += 1
    for (const line of lines) line.dispatchEvent(new MessageEvent('message', { data: 'new' }))
  }
}
