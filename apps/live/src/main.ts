// One open line to each app. It only ever says "there's something new": the app then asks for it, so a lost message loses nothing.
// Beside it, the place where a phone and a computer find each other, and where people meet who talk by link.
import { createServer, type IncomingMessage } from 'node:http'
import { LONGEST_SAID as LONGEST_IN_TALK, TALK_PATH, type AtDoor } from '@kakite/core/link/says'
import { LONGEST_SAID, PHONE_PATH } from '@kakite/core/phone/says'
import { Fault, whoseIs } from '@kakite/core/faults'
import { isWritten, itBroke, kindOf } from '@kakite/server/broke'
import { env } from '@kakite/server/env'
import { guestOf, isOurRoom, readPass } from '@kakite/server/live-pass'
import { askAfterLost, landAll, sendDue } from '@kakite/server/cards/out'
import { keepDrafts } from '@kakite/server/cards/waiting'
import { lookForAnswers } from '@kakite/server/inbox/answers'
import { lookOut } from '@kakite/server/inbox/lookout'
import { forgetHalfway, giveKeysBack, lookForBroken } from '@kakite/server/apps/by-itself'
import { askAfterStopped } from '@kakite/server/agent/clean-up'
import { landJobs, workDue } from '@kakite/server/agent/queue'
import { behindTalk, findTalk, guessedWrong } from '@kakite/server/talk-link'
import { NEWS_CHANNEL, TALK_CHANNEL } from '@kakite/server/turn'
import { forgetOldFilmsThere, hangUpLost, settleReadings } from '@kakite/server/signing'
import { copyAtNight, isHalfBack, listOutside } from '@kakite/server/outside'
import { tellBeforeItRunsOut } from '@kakite/server/running-out'
import { tellTroubles } from '@kakite/server/tell'
import { tidyUp } from '@kakite/server/tidy'
import { whereFrom } from '@kakite/server/where-from'
import { Client } from 'pg'
import { WebSocketServer, type WebSocket } from 'ws'
import { gives } from './give.ts'
import { welcomeToRoom } from './rooms.ts'
import { makeTalks } from './talks.ts'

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
const TELL_TROUBLES_EVERY_MS = 60_000,
  LOOK_WHATS_LEFT_EVERY_MS = 600_000,
  KEEP_OUTSIDE_EVERY_MS = 60_000
/** One a night. Between them it only looks if it's time. */
const COPY_EVERY_MS = 600_000
const FREE_PLACES_EVERY_MS = 3_000
const FORGET_FILMS_EVERY_MS = 300_000
const SETTLE_READINGS_EVERY_MS = 60_000
/** After "Sending in 1", nobody should wait for the next look. */
const SEND_EVERY_MS = 500,
  WORK_EVERY_MS = 500
/** One change is often told more than once in the same moment. */
const SOON_MS = 15
const ASK_AFTER_LOST_EVERY_MS = 30_000,
  KEEP_DRAFTS_EVERY_MS = 2_000
const GIVE_KEYS_BACK_EVERY_MS = 5_000,
  LOOK_FOR_BROKEN_EVERY_MS = 900_000,
  FORGET_HALFWAY_EVERY_MS = 300_000
/** People at a door that went away. And a talk whose link is over, when nobody could tell us. */
const LOOK_AT_DOORS_EVERY_MS = 2_000,
  /** Whoever opens their computer hears within this that somebody wrote. How often each app is really asked is decided there. */
  LOOK_OUT_EVERY_MS = 30_000,
  LOOK_FOR_OVER_EVERY_MS = 60_000
/** Our server gives a program ten seconds to stop. */
const LANDS_WITHIN_MS = 8_000
/** Open lines from one address. A whole school, or everybody on one phone network, can share it. Guess. */
const MOST_FROM_ONE_ADDRESS = 400

const NEWS = JSON.stringify({ news: true })
const lines = new Map<string, Set<WebSocket>>()
const alive = new WeakSet<WebSocket>()
let listening = false

const tell = (person: string) => lines.get(person)?.forEach((line) => line.send(NEWS))
/** An app that's older than this doesn't know what it means, and only looks for news. */
const tellDoor = (person: string, words: AtDoor) => {
  const theirs = lines.get(person)
  theirs?.forEach((line) => line.send(JSON.stringify(words)))
  return theirs?.size ?? 0
}
const talks = makeTalks({
  person: readPass,
  behind: behindTalk,
  find: findTalk,
  guessedWrong,
  idOf: guestOf,
  tell: tellDoor,
})
const lookBehind = async (code: string) => {
  const link = await behindTalk(code)
  if (link && !link.isOver) talks.belongsTo(code, link.owner)
  else talks.over(code)
}
const lookForOver = async () => {
  for (const code of talks.codes()) await lookBehind(code)
}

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
    line.on('close', () => {
      clearTimeout(enough)
      theirs.delete(line)
      if (!theirs.size && lines.get(person) === theirs) lines.delete(person)
    })
    line.send(NEWS)
    talks.cameHome(person)
  })
}

let soon: NodeJS.Timeout | undefined
/** Whatever changed may have been a new job, or the yes one waited for. All that comes in the same moment is one look. */
const workSoon = () => {
  soon ??= setTimeout(() => {
    soon = undefined
    void work()
  }, SOON_MS)
}

async function listen() {
  const database = new Client({ connectionString: env.database })
  const again = () => {
    if (listening) console.error('lost the database, trying again')
    listening = false
    database.removeAllListeners('end')
    void database.end().catch(() => {})
    setTimeout(listen, LISTEN_AGAIN_MS)
  }
  database.on('error', () => {})
  database.on('notification', ({ channel, payload }) => {
    if (!payload) return
    if (channel === TALK_CHANNEL) void lookBehind(payload).catch(() => {})
    else {
      tell(payload)
      workSoon()
    }
  })
  try {
    await database.connect()
    await database.query(`listen ${NEWS_CHANNEL}`)
    await database.query(`listen ${TALK_CHANNEL}`)
    database.on('end', again)
    listening = true
    // Something may have changed while nobody was listening.
    for (const person of lines.keys()) tell(person)
    void lookForOver().catch(() => {})
  } catch {
    again()
  }
}

// Nothing goes out and nothing is worked on before what was deleted since is out of it again.
if (await isHalfBack())
  throw new Error('This database was only half brought back. Run scripts/bring-back.sh on it once more.')

const web = createServer((request, answer) => {
  if (gives(request, answer, env.downloads)) return
  const well = request.url === '/health' && listening
  answer
    .writeHead(well ? 200 : request.url === '/health' ? 503 : 404, { 'content-type': 'application/json' })
    .end(JSON.stringify({ well, version: env.release }))
})
const news = new WebSocketServer({ noServer: true, maxPayload: LONGEST_PASS }),
  rooms = new WebSocketServer({ noServer: true, maxPayload: LONGEST_SAID }),
  talking = new WebSocketServer({ noServer: true, maxPayload: LONGEST_IN_TALK })
const everyLine = () => [...news.clients, ...rooms.clients, ...talking.clients]
const from = new Map<string, number>()
const addressOf = ({ headers, socket }: IncomingMessage) => whereFrom(headers['x-forwarded-for'], socket.remoteAddress)
web.on('upgrade', (request, socket, head) => {
  const goesTo = [
      [PHONE_PATH, rooms],
      [TALK_PATH, talking],
    ] as const,
    its = goesTo.find(([path]) => request.url?.endsWith(path))?.[1] ?? news,
    address = addressOf(request),
    now = (from.get(address) ?? 0) + 1
  if (now > MOST_FROM_ONE_ADDRESS) return socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n')
  from.set(address, now)
  socket.once('close', () => {
    const left = (from.get(address) ?? 1) - 1
    if (left) from.set(address, left)
    else from.delete(address)
  })
  its.handleUpgrade(request, socket, head, (line) => {
    keep(line)
    if (its === news) return welcome(line)
    if (its === rooms) welcomeToRoom(line, { pass: (pass) => Boolean(readPass(pass)), room: isOurRoom })
    else talks.welcome(line, address)
    const enough = setTimeout(() => line.close(4000, 'come again'), LINE_LASTS_MS)
    line.on('close', () => clearTimeout(enough))
  })
})

async function look() {
  for (const line of everyLine()) {
    if (!alive.has(line)) {
      line.terminate()
      continue
    }
    alive.delete(line)
    line.ping()
  }
}
const tidy = () => tidyUp().catch((error) => console.error('couldn’t tidy up', error))

/** Whoever runs Kakite hears of it, unless they stopped that part themselves. */
async function couldnt(what: string, error: unknown) {
  const { code } = kindOf(error),
    fault = error instanceof Fault ? error.code : undefined
  if (fault === 'stopped') return
  console.error(`couldn’t ${what}`, code)
  if (!isWritten(error))
    await itBroke((fault && whoseIs(fault)) || 'kakite', `couldn't ${what}: ${code}`).catch(() => {}) // The database itself is away. It says so by not being well.
}
/** One after the other: when one takes long, the next waits. */
const oneAtATime = (what: string, work: () => Promise<unknown>) => {
  let busy = false
  return async () => {
    if (busy) return
    busy = true
    await work().catch((error) => couldnt(what, error))
    busy = false
  }
}
const every = (ms: number, what: string, work: () => Promise<unknown>) => setInterval(oneAtATime(what, work), ms)
const work = oneAtATime('work on a job', () => workDue())
const clocks = [
  every(STILL_THERE_MS, 'look who’s still there', look),
  every(TIDY_EVERY_MS, 'tidy up', tidyUp),
  every(TELL_TROUBLES_EVERY_MS, 'tell what broke', () => tellTroubles()),
  every(LOOK_WHATS_LEFT_EVERY_MS, 'look what’s running out', () => tellBeforeItRunsOut()),
  every(COPY_EVERY_MS, 'copy the database', () => copyAtNight()),
  every(KEEP_OUTSIDE_EVERY_MS, 'keep outside what was deleted', () => listOutside()),
  every(FREE_PLACES_EVERY_MS, 'free a place', hangUpLost),
  every(FORGET_FILMS_EVERY_MS, 'forget old films', forgetOldFilmsThere),
  every(SETTLE_READINGS_EVERY_MS, 'count what was read', settleReadings),
  every(SEND_EVERY_MS, 'send what’s due', () => sendDue()),
  setInterval(work, WORK_EVERY_MS),
  every(ASK_AFTER_LOST_EVERY_MS, 'ask after what was lost', () => askAfterLost()),
  every(KEEP_DRAFTS_EVERY_MS, 'keep a draft', () => keepDrafts()),
  every(ASK_AFTER_LOST_EVERY_MS, 'ask after what was stopped halfway', askAfterStopped),
  every(LOOK_OUT_EVERY_MS, 'look who wrote', () => lookOut(lines.keys())),
  every(LOOK_OUT_EVERY_MS, 'look who never answered', () => lookForAnswers(lines.keys())),
  every(GIVE_KEYS_BACK_EVERY_MS, 'give keys back', giveKeysBack),
  every(LOOK_FOR_BROKEN_EVERY_MS, 'look which apps signed somebody out', lookForBroken),
  every(LOOK_AT_DOORS_EVERY_MS, 'look who’s at a door', async () => talks.look()),
  every(LOOK_FOR_OVER_EVERY_MS, 'look which talks are over', lookForOver),
  every(FORGET_HALFWAY_EVERY_MS, 'forget sign-ins that were never finished', forgetHalfway),
]

async function stop() {
  clocks.forEach(clearInterval)
  for (const line of everyLine()) line.close(1012, 'a new version is starting')
  // What's on its way comes first, or nobody would know if it went.
  await Promise.race([
    Promise.all([landAll(), landJobs()]),
    new Promise((enough) => {
      setTimeout(enough, LANDS_WITHIN_MS)
    }),
  ])
  web.close(() => process.exit(0))
}
process.on('SIGTERM', () => void stop())
process.on('SIGINT', () => void stop())

await listen()
void tidy()
web.listen(PORT, () => console.log(`the live line is open on ${PORT}`))
