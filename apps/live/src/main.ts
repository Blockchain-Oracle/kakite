// One open line to each app. It only ever says "there's something new": the app then asks for it, so a lost message loses nothing.
// Beside it, the place where a phone and a computer find each other.
import { createServer, type IncomingMessage } from 'node:http'
import { LONGEST_SAID, PHONE_PATH } from '@kakite/core/phone/says'
import { env } from '@kakite/server/env'
import { isOurRoom, readPass } from '@kakite/server/live-pass'
import { NEWS_CHANNEL } from '@kakite/server/things'
import { forgetOldFilmsThere, hangUpLost } from '@kakite/server/signing'
import { tidyUp } from '@kakite/server/tidy'
import { Client } from 'pg'
import { WebSocketServer, type WebSocket } from 'ws'
import { gives } from './give.ts'
import { welcomeToRoom } from './rooms.ts'

const PORT = Number(process.env.PORT ?? 3401)
/** Shorter than the minute after which some networks cut a silent line. */
const STILL_THERE_MS = 25_000
const SHOWS_PASS_WITHIN_MS = 5_000
const LONGEST_PASS = 1_000
const LISTEN_AGAIN_MS = 1_000
/** Then the app opens a new one, with a new pass. So somebody who was signed out can't keep listening. */
const LINE_LASTS_MS = 1_800_000
const TIDY_EVERY_MS = 3_600_000
/** There are only two live places for signing, so one that was left behind is freed quickly. */
const FREE_PLACES_EVERY_MS = 3_000
const FORGET_FILMS_EVERY_MS = 300_000
/** Open lines from one address. A whole school, or everybody on one phone network, can share it. Guess. */
const MOST_FROM_ONE_ADDRESS = 400

const NEWS = JSON.stringify({ news: true })
const lines = new Map<string, Set<WebSocket>>()
const alive = new WeakSet<WebSocket>()
let listening = false

const tell = (person: string) => lines.get(person)?.forEach((line) => line.send(NEWS))

function keep(line: WebSocket) {
  alive.add(line)
  line.on('pong', () => alive.add(line))
  line.on('error', () => line.terminate())
}

function welcome(line: WebSocket) {
  const tooLate = setTimeout(() => line.close(4401, 'no pass'), SHOWS_PASS_WITHIN_MS)
  line.once('message', (words) => {
    clearTimeout(tooLate)
    const person = readPass(String(words))
    if (!person) return line.close(4401, 'no pass')
    const theirs = lines.get(person) ?? new Set()
    lines.set(person, theirs.add(line))
    const enough = setTimeout(() => line.close(4000, 'come again'), LINE_LASTS_MS)
    line.on('close', () => { clearTimeout(enough); theirs.delete(line); if (!theirs.size && lines.get(person) === theirs) lines.delete(person) })
    line.send(NEWS)
  })
}

async function listen() {
  const database = new Client({ connectionString: env.database })
  const again = () => { if (listening) console.error('lost the database, trying again'); listening = false; database.removeAllListeners('end'); void database.end().catch(() => {}); setTimeout(listen, LISTEN_AGAIN_MS) }
  database.on('error', () => {})
  database.on('notification', ({ payload }) => { if (payload) tell(payload) })
  try {
    await database.connect()
    await database.query(`listen ${NEWS_CHANNEL}`)
    database.on('end', again)
    listening = true
    // Something may have changed while nobody was listening.
    for (const person of lines.keys()) tell(person)
  } catch { again() }
}

const web = createServer((request, answer) => {
  if (gives(request, answer, env.downloads)) return
  const well = request.url === '/health' && listening
  answer.writeHead(well ? 200 : request.url === '/health' ? 503 : 404, { 'content-type': 'application/json' }).end(JSON.stringify({ well, version: env.release }))
})
const news = new WebSocketServer({ noServer: true, maxPayload: LONGEST_PASS }), rooms = new WebSocketServer({ noServer: true, maxPayload: LONGEST_SAID })
const everyLine = () => [...news.clients, ...rooms.clients]
const from = new Map<string, number>()
/** Our server's front door writes this itself. */
const addressOf = ({ headers, socket }: IncomingMessage) => String(headers['x-forwarded-for'] ?? socket.remoteAddress)
web.on('upgrade', (request, socket, head) => {
  const isRoom = request.url?.endsWith(PHONE_PATH) ?? false, address = addressOf(request), now = (from.get(address) ?? 0) + 1
  if (now > MOST_FROM_ONE_ADDRESS) return socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n')
  from.set(address, now)
  socket.once('close', () => { const left = (from.get(address) ?? 1) - 1; if (left) from.set(address, left); else from.delete(address) })
  ;(isRoom ? rooms : news).handleUpgrade(request, socket, head, (line) => {
    keep(line)
    if (!isRoom) return welcome(line)
    welcomeToRoom(line, { pass: (pass) => Boolean(readPass(pass)), room: isOurRoom })
    const enough = setTimeout(() => line.close(4000, 'come again'), LINE_LASTS_MS)
    line.on('close', () => clearTimeout(enough))
  })
})

const looking = setInterval(() => {
  for (const line of everyLine()) {
    if (!alive.has(line)) { line.terminate(); continue }
    alive.delete(line)
    line.ping()
  }
}, STILL_THERE_MS)

const tidy = () => tidyUp().catch((error) => console.error('couldn’t tidy up', error))
const tidying = setInterval(tidy, TIDY_EVERY_MS)
let freeing = false
const places = setInterval(async () => {
  if (freeing) return
  freeing = true
  await hangUpLost().catch((error) => console.error('couldn’t free a place', error?.code))
  freeing = false
}, FREE_PLACES_EVERY_MS)
const films = setInterval(() => forgetOldFilmsThere().catch((error) => console.error('couldn’t forget old films', error?.code)), FORGET_FILMS_EVERY_MS)

function stop() {
  clearInterval(looking)
  clearInterval(tidying)
  clearInterval(places)
  clearInterval(films)
  for (const line of everyLine()) line.close(1012, 'a new version is starting')
  web.close(() => process.exit(0))
}
process.on('SIGTERM', stop)
process.on('SIGINT', stop)

await listen()
void tidy()
web.listen(PORT, () => console.log(`the live line is open on ${PORT}`))
