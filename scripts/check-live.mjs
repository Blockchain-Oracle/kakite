// Re-tests the real server: page, streaming, visitor address, slow uploads, closed port.
// Usage: PROBE_TOKEN=... node scripts/check-live.mjs https://address
import { execFile } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { writeFileSync, rmSync } from 'node:fs'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const base = process.argv[2]
const secret = process.env.PROBE_TOKEN
if (!base || !secret) throw new Error('usage: PROBE_TOKEN=... node scripts/check-live.mjs https://address')

const MB = 1_000_000
const PIECE_MB = 2
const SLOW_LINE = '125K' // 1 Mbps
const SLOWEST_LINE = '38K' // 0.3 Mbps: one piece must finish inside the proxy's 60 seconds
const probe = ['-sS', '-H', `x-probe: ${secret}`]
const curl = async (...args) => (await run('curl', args, { maxBuffer: 10 * MB })).stdout
const results = []
const check = async (name, test) => {
  const started = Date.now()
  try {
    results.push({ name, ok: true, detail: await test(), s: (Date.now() - started) / 1000 })
  } catch (error) {
    results.push({ name, ok: false, detail: String(error.stderr || error.message).trim(), s: (Date.now() - started) / 1000 })
  }
}
const must = (condition, message) => {
  if (!condition) throw new Error(message)
}

const stream = async () => {
  const response = await fetch(`${base}/api/probe/stream`, { headers: { 'x-probe': secret, 'accept-encoding': 'gzip, br, zstd' } })
  must(response.ok, `status ${response.status}`)
  const times = []
  for await (const _ of response.body) times.push(Date.now())
  const gaps = times.slice(1).map((time, i) => time - times[i])
  // Held back by a proxy, all pieces land together. One or two may bunch up on a busy line.
  must(gaps.filter((gap) => gap > 100).length >= 5, `arrived in ${times.length} pieces, gaps ${gaps}`)
  return `${times.length} pieces, gaps ${gaps.join(' ')} ms, encoding ${response.headers.get('content-encoding') ?? 'none'}`
}

const address = (family) => async () => {
  const { hostname } = new URL(base)
  const [host] = await lookup(hostname, { family, all: true }).catch(() => [])
  // curl -6 quietly wraps an IPv4 address when there is no IPv6 one, so look first.
  if (!host || host.address.startsWith('::ffff:')) return `not tested: ${hostname} has no IPv${family} address, so nobody arrives that way`
  const mine = (await curl('-sS', '-m', '10', `https://${family === 4 ? 'ipv4' : 'ipv6'}.icanhazip.com`)).trim()
  const seen = JSON.parse(await curl(...probe, '-m', '10', '--resolve', `${hostname}:443:[${host.address}]`, '-H', 'x-forwarded-for: 1.2.3.4', `${base}/api/probe/address`))
  must(seen.used === mine, `the server saw a different address (${seen.forwarded?.split(',').length ?? 0} entries)`)
  return 'right, and a faked one is ignored'
}

const sendPiece = async (line) => {
  const body = randomBytes(PIECE_MB * MB)
  const file = join(tmpdir(), `probe-${process.pid}-${line}`)
  writeFileSync(file, body)
  try {
    const text = await curl(...probe, '-m', '90', '--limit-rate', line, '-H', 'content-type: application/octet-stream', '--data-binary', `@${file}`, `${base}/api/probe/upload`)
    must(text.startsWith('{'), `answer: ${text.slice(0, 80) || 'none'}`)
    const got = JSON.parse(text)
    must(got.bytes === body.length && got.sha256 === createHash('sha256').update(body).digest('hex'), `arrived ${got.bytes} bytes`)
    return got.ms
  } finally {
    rmSync(file)
  }
}

const upload = (megabytes, line) => async () => {
  let ms = 0
  for (let sent = 0; sent < megabytes; sent += PIECE_MB) ms += await sendPiece(line)
  return `every piece whole, ${(ms / 1000).toFixed(0)} s in all`
}

const portClosed = async () => {
  const { address: host } = await lookup(new URL(base).hostname, { family: 4 })
  const open = await new Promise((resolve) => {
    const socket = connect({ host, port: 3000, timeout: 4_000 })
    socket.on('connect', () => (socket.destroy(), resolve(true)))
    socket.on('error', () => resolve(false)).on('timeout', () => (socket.destroy(), resolve(false)))
  })
  must(!open, 'port 3000 answers from outside')
  return 'closed'
}

const page = async () => {
  const [home, health, locked, missing] = await Promise.all(['/', '/api/health', '/api/probe/address', '/nope'].map((path) => fetch(base + path)))
  const policy = home.headers.get('content-security-policy') ?? ''
  must(home.ok && policy.includes('sha256-') && !policy.includes('sha256-INLINE'), 'home page or its policy is wrong')
  must(health.ok, `health says ${health.status}`)
  must(locked.status === 404 && missing.status === 404, 'a locked or missing address answers')
  return `up, database since ${(await health.json()).database.since}`
}

// Alone first: the slow uploads below would crowd this line and blur the timing.
await check('stream', stream)
await Promise.all([
  check('page and health', page),
  check('address over IPv4', address(4)),
  check('address over IPv6', address(6)),
  check('10 MB at 1 Mbps, in pieces', upload(10, SLOW_LINE)),
  check('one piece at 0.3 Mbps', upload(PIECE_MB, SLOWEST_LINE)),
  check('app port from outside', portClosed),
])
for (const { name, ok, detail, s } of results) console.log(`${ok ? 'pass' : 'FAIL'}  ${name} (${s.toFixed(1)} s): ${detail}`)
process.exitCode = results.every(({ ok }) => ok) ? 0 : 1
