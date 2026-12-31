// Lets the signed app write into real boxes, and asks the box itself what it holds afterwards. Kakite saying "it's in" is only half a proof.
//   pnpm write                 every box of ours, in Apple's web view and in Electron
//   pnpm write textedit        an empty page in TextEdit
//   pnpm write electron/rich   one of them
// The box has to be in front for this. So it waits until nobody has touched the computer for a while, stops the moment somebody does,
// and gives back the app that was in front. It never writes in anything it didn't open itself.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { sleep } from './browser.mjs'
import { openSigned } from './signed.mjs'

const HERE = resolve(import.meta.dirname, 'boxes'),
  ROOT = resolve(import.meta.dirname, '../..'),
  OURS = join(ROOT, '.data/boxes')
const PORT = 3599
/** Nobody has touched the keys or the mouse for this long. */
const AWAY_S = Number(process.env.AWAY ?? 75)
const KINDS = ['area', 'line', 'rich', 'chat', 'password', 'read', 'drops', 'drawn']
const FIRST = 'I can’t come tomorrow.',
  SECOND = 'Can we meet on Thursday? 👋 غدًا'

const say = (...words) => execFileSync(words[0], words.slice(1), { encoding: 'utf8' })
/** Milliseconds, like Date.now(). Kakite's own Command and V count as somebody at the keys, so it's written down when those went out. */
let ourKeysAt = 0
const idle = () => Number(/"HIDIdleTime" = (\d+)/.exec(say('ioreg', '-c', 'IOHIDSystem', '-d', '4'))?.[1] ?? 0) / 1e9
const inFront = () =>
  /bundleID="([^"]+)"/i.exec(
    say('sh', '-c', 'lsappinfo info -only bundleid $(lsappinfo front)').replace('CFBundleIdentifier"=', 'bundleID='),
  )?.[1]

let held = {}
const server = createServer(async (asked, answer) => {
  if (asked.method === 'POST') {
    held = JSON.parse(await new Response(asked).text())
    return answer.end()
  }
  answer.setHeader('content-type', 'text/html')
  answer.end(readFileSync(join(HERE, 'page.html')))
})

/** A small app of its own, because the Mac only brings real apps to the front. */
function appleApp() {
  const app = join(OURS, 'Boxes.app'),
    made = join(app, 'Contents/MacOS/Boxes')
  mkdirSync(join(app, 'Contents/MacOS'), { recursive: true })
  writeFileSync(
    join(app, 'Contents/Info.plist'),
    `<?xml version="1.0"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>dev.kakite.boxes</string><key>CFBundleExecutable</key><string>Boxes</string><key>CFBundlePackageType</key><string>APPL</string><key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict></dict></plist>`,
  )
  execFileSync('swiftc', ['-O', join(HERE, 'apple.swift'), '-o', made, '-swift-version', '5'])
  return app
}
const ELECTRON = join(ROOT, 'apps/desktop/node_modules/electron/dist/Electron.app')

const at = (kind, has) => `http://127.0.0.1:${PORT}/?kind=${kind}&has=${encodeURIComponent(has)}`
const PLACES = {
  apple: {
    is: 'dev.kakite.boxes',
    open: (kind, has) => say('open', '-n', join(OURS, 'Boxes.app'), '--args', at(kind, has)),
    close: () => say('sh', '-c', `pkill -f "${OURS}/Boxes.app" || true`),
    holds: () => held.holds,
  },
  electron: {
    is: 'com.github.Electron',
    open: (kind, has) =>
      say(
        'open',
        '-n',
        ELECTRON,
        '--args',
        `--user-data-dir=${OURS}/electron`,
        join(HERE, 'electron.cjs'),
        at(kind, has),
      ),
    close: () => say('sh', '-c', `pkill -f "user-data-dir=${OURS}/electron" || true`),
    holds: () => held.holds,
  },
  textedit: {
    is: 'com.apple.TextEdit',
    kinds: ['area'],
    open: (_, has) => {
      // A new one each time: a page that's open already keeps what it had.
      const file = join(OURS, `kakite-try-${Date.now()}.txt`)
      writeFileSync(file, has)
      say('open', '-a', 'TextEdit', file)
    },
    close: () => {},
    // It only saves when it's left. Then the file says it.
    holds: undefined,
  },
}

const touchedAt = () => Date.now() - idle() * 1000
const wasUs = () => touchedAt() < ourKeysAt + 150
async function whenAway() {
  const isAway = () => idle() >= AWAY_S || wasUs()
  if (!isAway()) console.log(`Waiting until nobody has touched the computer for ${AWAY_S} seconds.`)
  while (!isAway()) await sleep(1000)
}

async function until(is, ms = 9000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) if (await is()) return true
  return false
}

/** One turn, asked in the order the shape asks it. */
async function turn(kakite, words, after) {
  await kakite.ask('now', 'signing', false)
  const where = await kakite.ask('here', true)
  if (!where?.target) return { landed: `no place (${where?.cursor})`, where }
  const id = crypto.randomUUID(),
    from = performance.now()
  const landed = await kakite.ask('put', words, 'there', undefined, where.target, { id, ...(after && { after }) })
  ourKeysAt = Date.now()
  return { landed, id, ms: Math.round(performance.now() - from), where, receipt: await kakite.ask('receipt', id) }
}

async function tryIn(kakite, name, kind, has = '') {
  const place = PLACES[name],
    before = inFront(),
    started = Date.now()
  const steps = []
  const note = (step, result, holds) => steps.push({ step, result, holds })
  held = {}
  try {
    place.open(kind, has)
    if (!(await until(() => inFront() === place.is))) return [{ step: 'open', result: `never in front (${inFront()})` }]
    if (place.holds) await until(() => held.kind === kind)
    // Electron only tells what has the cursor two seconds after it was first asked.
    await kakite.ask('here', false)
    await sleep(name === 'electron' ? 2300 : 700)
    const isAlone = () => (wasUs() || touchedAt() < started) && inFront() === place.is
    const revise = async (...what) => {
      const became = await kakite.ask('reviseInsertion', ...what)
      ourKeysAt = Date.now()
      return became
    }
    const holds = async () => (await sleep(250), place.holds?.())
    if (!isAlone()) return [{ step: 'open', result: BACK }]
    const one = await turn(kakite, FIRST)
    note(`first words (${one.where?.cursor}, ${one.ms} ms)`, one.landed, await holds())
    if (one.landed !== 'in' || !isAlone()) return steps
    const two = await turn(kakite, SECOND, one.id)
    note(`second words (${two.ms} ms)`, two.landed, await holds())
    if (two.landed !== 'in' || !isAlone()) return steps
    note('undo', await revise(two.id, crypto.randomUUID()), await holds())
    if (!isAlone()) return steps
    const three = await turn(kakite, FIRST)
    note('again after undo', three.landed, await holds())
    const next = crypto.randomUUID()
    if (three.landed === 'in' && isAlone())
      note('as I signed it', await revise(three.id, next, 'Tomorrow, no.'), await holds())
    return steps
  } finally {
    await kakite.ask('now', 'away')
    if (before) say('open', '-b', before)
    place.close()
    if (held.sent) note('ENTER WAS PRESSED', held.sent)
  }
}

const asked = process.argv.slice(2)
const wanted = (asked.length ? asked : ['apple', 'electron']).flatMap((one) => {
  const [name, kind] = one.split('/')
  return (kind ? [kind] : (PLACES[name].kinds ?? KINDS)).map((each) => [name, each])
})
mkdirSync(OURS, { recursive: true })
if (wanted.some(([name]) => name === 'apple')) appleApp()
await new Promise((up) => server.listen(PORT, '127.0.0.1', up))
const kakite = await openSigned()
await kakite.ask('setTypes', true)
if (!(await kakite.ask('types'))) throw new Error('The Mac doesn’t let this build write. Is it signed?')
const BACK = 'somebody is back'
for (const [name, kind] of wanted) {
  let steps
  do {
    await whenAway()
    steps = await tryIn(kakite, name, kind, process.env.HAS ?? '')
  } while (steps.some(({ result }) => result === BACK))
  console.log(`\n${name}/${kind}`)
  for (const { step, result, holds } of steps)
    console.log(`  ${step}: ${JSON.stringify(result)}${holds === undefined ? '' : `  holds ${JSON.stringify(holds)}`}`)
}
kakite.close()
rmSync(join(OURS, 'electron'), { recursive: true, force: true })
process.exit(0)
