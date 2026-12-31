// One hidden Chrome for the tools in this folder, and the open Mac app (`pnpm app`) as another page to look at.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const DESIGN = resolve(import.meta.dirname, '../../context/design/app')
export const PROTOTYPE = 'http://127.0.0.1:3481'
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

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

export async function openChrome() {
  const profile = mkdtempSync(join(tmpdir(), 'kakite-look-'))
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--mute-audio',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )
  const port = await new Promise((done) => {
    chrome.stderr.on('data', (said) => {
      const found = /127\.0\.0\.1:(\d+)/.exec(said)
      if (found) done(found[1])
    })
  })
  return {
    page: async (address, size) => {
      const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
      const page = await attach(target.webSocketDebuggerUrl, size, () =>
        fetch(`http://127.0.0.1:${port}/json/close/${target.id}`),
      )
      await page.go(address)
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

async function attach(address, { width, height, dark = false }, leave = () => {}) {
  const socket = new WebSocket(address),
    waiting = new Map(),
    broken = []
  let last = 0
  await new Promise((done) => {
    socket.addEventListener('open', done)
  })
  socket.addEventListener('message', ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data)
    if (id) {
      waiting.get(id)?.(result ?? error)
      waiting.delete(id)
    } else if (method === 'Runtime.exceptionThrown')
      broken.push(params.exceptionDetails.exception?.description?.split('\n')[0] ?? 'something')
  })
  const send = (method, params = {}) =>
    new Promise((done) => {
      waiting.set(++last, done)
      socket.send(JSON.stringify({ id: last, method, params }))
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
  return {
    broken,
    run,
    resize,
    leave,
    go: (to) => send('Page.navigate', { url: to }),
    reload: () => send('Page.reload'),
    write: (text) => send('Input.insertText', { text }),
    // Then the pointer goes to the edge: pages wait while it rests on a button.
    click: async (x, y) => {
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await mouse(type, x, y)
      await mouse('mouseMoved', 1, height - 1)
    },
    picture: async () =>
      Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data ?? '', 'base64'),
  }
}
