// The landing page: shows it, and keeps who joined.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { join } from 'node:path'
import { readFiles, sendFile } from './files.ts'
import { List } from './list.ts'
import { leaving, left, lost } from './pages.ts'
import { settings } from './settings.ts'
import { Often } from './often.ts'
import { Welcome } from './welcome.ts'

const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]{2,}$/,
  LONGEST_EMAIL = 254,
  LONGEST_BODY = 1000
const PAGE = /^\/(privacy|demo)\/?$/i,
  LEAVE = /^\/off\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/
/** Where the film's pieces and its player come from (film.sh, `data-from` in demo.html). */
const FILM = 'https://kakite-film.pages.dev'
const SAFE = {
  'content-security-policy': [
    "default-src 'self'",
    `script-src 'self' ${FILM}`,
    `connect-src 'self' ${FILM}`,
    `media-src 'self' blob: ${FILM}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: ${FILM}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; '),
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  ...(settings.address.startsWith('https:') ? { 'strict-transport-security': 'max-age=31536000' } : {}),
}

const files = await readFiles(join(import.meta.dirname, '../public')),
  list = new List(settings.database),
  welcome = new Welcome(list)
// A whole room at an event can share one internet address, so it isn't tight.
const joins = new Often(40)

const say = (response: ServerResponse, status: number, body = '', type = 'text/html; charset=utf-8', more = {}) => {
  response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', ...more }).end(body)
}
/** Our server's front door writes the visitor's own address last. */
const from = (request: IncomingMessage) =>
  String(request.headers['x-forwarded-for'] ?? request.socket.remoteAddress)
    .split(',')
    .at(-1)!
    .trim()

async function read(request: IncomingMessage) {
  let body = ''
  for await (const piece of request) {
    body += piece
    if (body.length > LONGEST_BODY) return
  }
  return body
}

async function joinList(request: IncomingMessage, response: ServerResponse) {
  if (request.headers.origin && URL.parse(request.headers.origin)?.host !== request.headers.host)
    return say(response, 403)
  const body = await read(request)
  let email: unknown
  try {
    email = JSON.parse(body ?? '').email
  } catch {
    return say(response, 400)
  }
  if (typeof email !== 'string') return say(response, 400)
  email = email.trim().toLowerCase()
  if ((email as string).length > LONGEST_EMAIL || !EMAIL.test(email as string)) return say(response, 400)
  if (!joins.may(from(request))) return say(response, 429)
  const isNew = await list.join(email as string)
  if (isNew) welcome.look()
  say(response, isNew ? 201 : 200, JSON.stringify({ mail: welcome.isOn }), 'application/json')
}

async function answer(request: IncomingMessage, response: ServerResponse) {
  const path = URL.parse(request.url ?? '/', 'http://page')?.pathname ?? '/',
    looks = request.method === 'GET' || request.method === 'HEAD'
  if (request.headers.host === `www.${new URL(settings.address).host}`)
    return say(response, 308, '', undefined, { location: settings.address + path })
  for (const [name, value] of Object.entries(SAFE)) response.setHeader(name, value)

  if (path === '/waitlist') return request.method === 'POST' ? joinList(request, response) : say(response, 405)
  const leaves = LEAVE.exec(path)?.[1]
  if (leaves && request.method === 'POST') {
    await list.leave(leaves)
    return say(response, 200, left)
  }
  if (!looks) return say(response, 405)
  if (leaves) return say(response, 200, leaving(leaves)) // looking changes nothing: some mail programs open every link to check it
  if (path === '/health') {
    await list.isWell()
    return say(
      response,
      200,
      JSON.stringify({ well: true, version: settings.release, mail: welcome.isOn }),
      'application/json',
    )
  }
  let name = path
  try {
    name = decodeURIComponent(path)
  } catch {
    /* then it isn't one of our files either */
  }
  const page = PAGE.exec(name)?.[1]?.toLowerCase()
  const file = files.get(page ? `/${page}.html` : name.endsWith('/') ? `${name}index.html` : name)
  return file ? sendFile(request, response, file) : say(response, 404, lost)
}

await list.open()
createServer((request, response) => {
  answer(request, response).catch((error: unknown) => {
    console.error('page:', error instanceof Error ? error.message : error)
    if (response.headersSent) response.destroy()
    else say(response, 500)
  })
}).listen(settings.port, () => console.log(`open on ${settings.port}, welcome emails ${welcome.isOn ? 'on' : 'off'}`))
welcome.start()

/** What's being answered when the new one takes over gets this long. */
const LAST_ANSWERS_MS = 1000
// It answers until the end, and then it's gone at once. One that only stops listening still gets half of the visitors
// from the proxy for as long as somebody watches a film from it, and they'd see “Bad Gateway”.
for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.once(signal, () => {
    welcome.stop()
    setTimeout(() => void list.close().finally(() => process.exit(0)), LAST_ANSWERS_MS)
  })
