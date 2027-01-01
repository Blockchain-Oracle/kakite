// Runs the built server as it runs online, with a real database and a Resend that only pretends.
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { Pool } from 'pg'

const DATABASE = process.env.DATABASE_URL ?? 'postgres://kakite@127.0.0.1:5493/landing_test',
  PORT = 3499,
  SITE = `http://127.0.0.1:${PORT}`
type Letter = { to: string; subject: string; html: string; text: string; headers: Record<string, string> }
const letters: Letter[] = []
let answers: { status: number; body: object } | undefined, server: ChildProcess

const resend = createServer(async (request, response) => {
  let body = ''
  for await (const piece of request) body += piece
  if (answers) {
    response.writeHead(answers.status, { 'content-type': 'application/json' }).end(JSON.stringify(answers.body))
    return
  }
  letters.push(JSON.parse(body))
  response.writeHead(200, { 'content-type': 'application/json' }).end('{"id":"pretend"}')
})
const db = new Pool({ connectionString: DATABASE })
const joining = (email: unknown, headers = {}) =>
  fetch(`${SITE}/waitlist`, { method: 'POST', body: JSON.stringify({ email }), headers: { origin: SITE, ...headers } })
const until = async (is: () => boolean | Promise<boolean>) => {
  for (let i = 0; i < 100; i++) {
    if (await is()) return
    await new Promise((done) => setTimeout(done, 50))
  }
  assert.fail('it never happened')
}

before(async () => {
  assert.match(
    new URL(DATABASE).hostname,
    /^(localhost|127\.0\.0\.1)$/,
    'these checks empty the list, so only on this computer',
  )
  await db.query('drop table if exists waitlist')
  resend.listen(0, '127.0.0.1')
  await once(resend, 'listening')
  const { port } = resend.address() as { port: number }
  server = spawn(process.execPath, [join(import.meta.dirname, '../dist/main.mjs')], {
    stdio: ['ignore', 'pipe', 'inherit'],
    env: {
      ...process.env,
      PORT: String(PORT),
      ADDRESS: SITE,
      DATABASE_URL: DATABASE,
      WELCOME: 'on',
      RESEND_API_KEY: 're_pretend',
      RESEND_BASE_URL: `http://127.0.0.1:${port}`,
    },
  })
  await once(server.stdout!, 'data')
})
after(async () => {
  server.kill('SIGTERM')
  await once(server, 'exit')
  resend.close()
  await db.end()
})

test('somebody joins: saved, and welcomed once', async () => {
  const first = await joining('  Ola@Example.com ')
  assert.equal(first.status, 201)
  assert.deepEqual(await first.json(), { mail: true })
  await until(() => letters.length === 1)
  assert.equal(letters[0]!.to, 'ola@example.com')
  assert.match(letters[0]!.html, /You’re on the list\./)
  assert.match(letters[0]!.html, /thank-you\.gif/)
  assert.match(letters[0]!.text, /the day Kakite is ready/)
  assert.equal((await joining('ola@example.com')).status, 200)
  await until(async () => (await db.query('select 1 from waitlist where welcomed_at is not null')).rowCount === 1)
  assert.equal(letters.length, 1)
})

test('what isn’t an email isn’t saved', async () => {
  for (const wrong of [
    '',
    'ola',
    'ola@example',
    'a b@example.com',
    '<x>@example.com',
    `${'a'.repeat(260)}@example.com`,
    5,
    null,
  ])
    assert.equal((await joining(wrong)).status, 400, String(wrong))
  assert.equal((await fetch(`${SITE}/waitlist`, { method: 'POST', body: 'no' })).status, 400)
  assert.equal((await joining('else@example.com', { origin: 'https://somewhere-else.example' })).status, 403)
  assert.equal((await fetch(`${SITE}/waitlist`)).status, 405)
  assert.equal((await db.query('select 1 from waitlist')).rowCount, 1)
})

test('Resend says no: the person stays saved, and nobody is lost', async () => {
  answers = { status: 429, body: { name: 'daily_quota_exceeded', message: 'full', statusCode: 429 } }
  assert.equal((await joining('late@example.com')).status, 201)
  const row = async () =>
    (
      await db.query(
        "select tries, welcomed_at, next_try_at > now() + interval '1 minute' as later from waitlist where email = 'late@example.com'",
      )
    ).rows[0]
  await until(async () => (await row()).later === true && (await row()).tries === 0)
  assert.equal((await row()).welcomed_at, null)
  answers = undefined
})

test('opening the link in the email changes nothing, pressing the button takes them out', async () => {
  const off = letters[0]!.headers['List-Unsubscribe']!.slice(1, -1)
  assert.match(await (await fetch(off)).text(), /Leave the list\?/)
  assert.equal((await db.query("select 1 from waitlist where email = 'ola@example.com'")).rowCount, 1)
  assert.match(
    await (await fetch(off, { method: 'POST', body: 'List-Unsubscribe=One-Click' })).text(),
    /You’re off the list/,
  )
  assert.equal((await db.query("select 1 from waitlist where email = 'ola@example.com'")).rowCount, 0)
  assert.equal((await fetch(`${SITE}/off/not-a-code`)).status, 404)
})

test('the page, its films in pieces, and what isn’t there', async () => {
  const page = await fetch(SITE)
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-security-policy')!, /default-src 'self'/)
  const piece = await fetch(`${SITE}/app/a/thanks1.mov`, { headers: { range: 'bytes=0-1' } })
  assert.equal(piece.status, 206)
  assert.equal((await piece.arrayBuffer()).byteLength, 2)
  assert.match(piece.headers.get('content-range')!, /^bytes 0-1\/\d+$/)
  assert.equal((await fetch(`${SITE}/privacy`)).status, 200)
  for (const gone of ['/nothing', '/list', '/../package.json', '/%2e%2e/package.json', '/%'])
    assert.equal((await fetch(SITE + gone)).status, 404, gone)
  assert.equal((await (await fetch(`${SITE}/health`)).json()).well, true)
})

test('/demo and the film it names, whole and in pieces', async () => {
  for (const way of ['/demo', '/demo/', '/Demo']) assert.equal((await fetch(SITE + way)).status, 200, way)
  const page = await (await fetch(`${SITE}/demo`)).text(),
    film = /data-film="([^"]+)"/.exec(page)![1]!
  // Its pieces and the player come from somewhere else, and the page may only ask there if its rules say so.
  const pieces = /data-from="([^"]+)"/.exec(page)![1]!,
    rules = (await fetch(`${SITE}/demo`)).headers.get('content-security-policy')!
  for (const what of ['script-src', 'connect-src', 'media-src'])
    assert.ok(
      rules.split('; ').some((rule) => rule.startsWith(`${what} 'self'`) && rule.includes(pieces)),
      what,
    )
  assert.match(page, /data-print="sha384-[A-Za-z0-9+/]{64}"/)
  for (const url of [`${film}.mp4`, `${film}-small.mp4`]) {
    const head = await fetch(SITE + url, { method: 'HEAD' }),
      size = Number(head.headers.get('content-length'))
    assert.equal(head.status, 200, url)
    assert.equal(head.headers.get('content-type'), 'video/mp4')
    assert.ok(size > 8_000_000, 'long enough to be sent from the disk')
    const whole = Buffer.from(await (await fetch(SITE + url)).arrayBuffer())
    assert.equal(whole.length, size)
    const middle = await fetch(SITE + url, { headers: { range: `bytes=${size - 5000}-${size - 1001}` } }),
      end = await fetch(SITE + url, { headers: { range: 'bytes=-1000' } })
    assert.equal(middle.status, 206)
    assert.equal(middle.headers.get('content-range'), `bytes ${size - 5000}-${size - 1001}/${size}`)
    assert.ok(
      Buffer.concat([Buffer.from(await middle.arrayBuffer()), Buffer.from(await end.arrayBuffer())]).equals(
        whole.subarray(size - 5000),
      ),
    )
    assert.equal((await fetch(SITE + url, { headers: { range: `bytes=${size}-` } })).status, 416)
  }
  const leaves = new AbortController(),
    half = await fetch(`${SITE}${film}.mp4`, { signal: leaves.signal })
  assert.equal(half.status, 200)
  leaves.abort() // somebody closes the page halfway
  assert.equal((await fetch(`${SITE}/health`)).status, 200)
})

test('one address can’t fill the list', async () => {
  const seen = new Set<number>()
  for (let i = 0; i < 45; i++) seen.add((await joining(`many${i}@example.com`)).status)
  assert.ok(seen.has(429))
})
