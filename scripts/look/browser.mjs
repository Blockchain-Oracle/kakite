// One hidden Chrome for the tools in this folder, and the open Mac app (`pnpm app`) as another page to look at.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const DESIGN = resolve(import.meta.dirname, '../../context/design/app')
export const PROTOTYPE = 'http://127.0.0.1:3481'
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const LOOKS_EVERY_MS = 100,
  STILL_MS = 1_200,
  WHAT_IT_SAYS = `[...document.querySelectorAll('iframe')].filter((one) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((one) => one.contentDocument?.body?.innerText ?? '').join('|') + document.body.innerText`

const isUp = () =>
  fetch(PROTOTYPE).then(
    (answer) => answer.ok,
    () => false,
  )

/** The prototype, on this computer only. Started when nobody has it open yet. */
export async function openPrototype() {
  if (await isUp()) return () => {}
  const server = spawn(process.execPath, ['serve.mjs', '3481'], { cwd: DESIGN, stdio: 'ignore' })
  for (let i = 0; i < 40 && !(await isUp()); i++) await sleep(100)
  return () => server.kill()
}

/** `camera`: a .mjpeg film that plays where somebody's camera would be, over and over. `speaks`: a page may make a sound before anybody pressed on it. */
export async function openChrome({ camera, speaks = false } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'kakite-look-'))
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--mute-audio',
      ...(speaks ? ['--autoplay-policy=no-user-gesture-required'] : []),
      '--use-angle=metal',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      ...(camera ? [`--use-file-for-fake-video-capture=${camera}`] : []),
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )
  const [, address, port] = await new Promise((done) => {
    chrome.stderr.on('data', (said) => {
      const found = /(ws:\/\/127\.0\.0\.1:(\d+)\S+)/.exec(said)
      if (found) done(found)
    })
  })
  const { send } = await connect(address)
  return {
    // Every page in a window of its own: Chrome lets the movement on a tab behind another one stand still.
    // `isNew`: somebody else at the same computer. Nothing the others left is there. `before`: runs in every page before anything of ours does.
    page: async (at, size, { isNew = false, before } = {}) => {
      const own = isNew ? await send('Target.createBrowserContext') : {}
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true, ...own })
      const page = await attach(`ws://127.0.0.1:${port}/devtools/page/${targetId}`, size, () =>
        send('Target.closeTarget', { targetId }),
      )
      if (before) await page.before(before)
      await page.go(at)
      return page
    },
    close: () => {
      chrome.once('exit', () => rmSync(profile, { recursive: true, force: true, maxRetries: 5 }))
      chrome.kill()
    },
  }
}

/** The window of the Mac app that `pnpm app` has open. `which`: home, over (at the notch) or glass (the drawing). */
export async function macWindow(port, size, which = 'home') {
  const open = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const target = open.find(({ url }) =>
    (which === 'home' ? /^kakite:\/\/app\/(?!over|glass)/ : new RegExp(`^kakite://app/${which}`)).test(url),
  )
  if (!target) throw new Error(`The Mac app has no “${which}” window open. Is \`pnpm app\` running?`)
  return attach(target.webSocketDebuggerUrl, size)
}

async function connect(address, hear = () => {}) {
  const socket = new WebSocket(address),
    waiting = new Map()
  let last = 0
  await new Promise((done) => {
    socket.addEventListener('open', done)
  })
  socket.addEventListener('message', ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data)
    if (!id) return hear(method, params)
    waiting.get(id)?.(result ?? error)
    waiting.delete(id)
  })
  const send = (method, params = {}) =>
    new Promise((done) => {
      waiting.set(++last, done)
      socket.send(JSON.stringify({ id: last, method, params }))
    })
  return { send }
}

async function attach(address, { width, height, dark = false }, leave = () => {}) {
  const broken = [],
    frames = []
  const { send } = await connect(address, (method, params) => {
    if (method === 'Runtime.exceptionThrown')
      broken.push(params.exceptionDetails.exception?.description?.split('\n')[0] ?? 'something')
    // What React caught and showed as "Something broke" was thrown all the same.
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      const thrown = params.args.find(({ subtype }) => subtype === 'error')
      if (thrown) broken.push(thrown.description.split('\n').slice(0, 3).join(' '))
    }
    if (method !== 'Page.screencastFrame') return
    frames.push({ at: params.metadata.timestamp, data: params.data })
    void send('Page.screencastFrameAck', { sessionId: params.sessionId })
  })
  const run = async (code) =>
    (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true })).result?.value
  const resize = (to) =>
    send('Emulation.setDeviceMetricsOverride', { width, height: to, deviceScaleFactor: 1, mobile: false })
  await Promise.all([send('Page.enable'), send('Runtime.enable'), resize(height)])
  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }],
  })
  const mouse = (type, x, y) =>
    send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 })
  /** Waits for it, and fails loudly when it doesn't come. */
  const until = async (code, atMost = 15_000) => {
    for (let waited = 0; waited < atMost; waited += LOOKS_EVERY_MS) {
      if (await run(`Boolean(${code})`)) return
      await sleep(LOOKS_EVERY_MS)
    }
    throw new Error(`It never came: ${code}`)
  }
  /** Nothing that can be read changes any more, in any of its frames. What only moves isn't waited for. `also`: something else that has to be so all that time. */
  const stands = async (atMost = 9_000, also = 'true') => {
    let before,
      since = 0
    for (let waited = 0; waited < atMost && since < STILL_MS; waited += LOOKS_EVERY_MS) {
      const [now, isSo] = await Promise.all([run(WHAT_IT_SAYS), run(`Boolean(${also})`)])
      since = isSo && now === before ? since + LOOKS_EVERY_MS : 0
      before = now
      await sleep(LOOKS_EVERY_MS)
    }
  }
  return {
    broken,
    run,
    until,
    stands,
    resize,
    leave,
    /** Films the page from now on: Chrome sends a picture whenever something moved. */
    film: async () => {
      await send('Page.startScreencast', {
        format: 'jpeg',
        quality: 70,
        maxWidth: 900,
        maxHeight: 900,
        everyNthFrame: 6,
      })
      return frames
    },
    before: (source) => send('Page.addScriptToEvaluateOnNewDocument', { source }),
    go: (to) => send('Page.navigate', { url: to }),
    reload: () => send('Page.reload'),
    write: (text) => send('Input.insertText', { text }),
    // Then the pointer goes to the edge: pages wait while it rests on a button.
    click: async (x, y) => {
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await mouse(type, x, y)
      await mouse('mouseMoved', 1, height - 1)
    },
    /** What opens when the pointer goes over it. */
    point: (x, y) => mouse('mouseMoved', x, y),
    picture: async () =>
      Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data ?? '', 'base64'),
  }
}
