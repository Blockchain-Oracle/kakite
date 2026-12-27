// A test app for the hard Mac parts. Never shipped: built only by `pnpm --filter @app/desktop lab`.
import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, globalShortcut, protocol } from 'electron'
import { APP_ID } from '@app/core/constants/app-id'
import { APP_HOST, APP_ORIGIN, APP_SCHEME } from '@app/core/constants/origins'
import { createBar, showBar } from './bar'
import { frontApp, insert, mayInsert } from '../src/main/mac'
import { declareSchemes } from '../src/main/origin'
import { lockPermissions } from '../src/main/permissions'

const TRIES = 50
const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

declareSchemes()
app.setPath('userData', join(app.getPath('appData'), APP_ID))
const log = (entry: Record<string, unknown>) => {
  appendFileSync(join(app.getPath('userData'), 'lab.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`)
}

async function put(text: string, byTyping: boolean) {
  const target = await frontApp()
  if (!target) return
  const started = performance.now()
  const result = await insert(text, { pid: target.pid, byTyping })
  log({ did: byTyping ? 'type' : 'paste', into: target.bundleId, result, ms: Math.round(performance.now() - started) })
  if (result === 'notAllowed') await mayInsert(target.bundleId, true)
}

async function manyTimes(byTyping: boolean) {
  for (let turn = 1; turn <= TRIES; turn++) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other is the point
    await put(`[${turn}] `, byTyping)
    // oxlint-disable-next-line no-await-in-loop
    await pause(150)
  }
}

async function tryCamera() {
  const view = new BrowserWindow({ width: 640, height: 560, title: 'Camera test' })
  view.webContents.on('page-title-updated', (_event, title) => {
    if (title.includes('{')) log({ did: 'camera', ...JSON.parse(title.slice('camera '.length)) })
  })
  await view.loadURL(`${APP_ORIGIN}/camera.html`)
}

const SENTENCE = 'Signed once, written here. “Olá” 👋 '
const JOBS: Record<string, () => Promise<void>> = {
  paste: () => put(SENTENCE, false),
  type: () => put(SENTENCE, true),
  paste50: () => manyTimes(false),
  type50: () => manyTimes(true),
  camera: tryCamera,
}

void app.whenReady().then(async () => {
  protocol.registerSource(APP_SCHEME, {
    routes: [{ match: { host: APP_HOST }, source: { type: 'directory', root: join(app.getAppPath(), 'lab/page') } }],
  })
  lockPermissions()
  const bar = createBar()
  await bar.loadURL(`${APP_ORIGIN}/bar.html`)
  bar.on('page-title-updated', async (_event, title) => {
    log({ did: `pressed ${title}`, front: (await frontApp())?.bundleId, barHasFocus: bar.isFocused() })
    await JOBS[title.split(' ')[0] ?? '']?.()
  })
  const before = await frontApp()
  showBar(bar)
  await pause(500)
  log({ did: 'show', before: before?.bundleId, after: (await frontApp())?.bundleId, barHasFocus: bar.isFocused() })

  globalShortcut.register('Control+Alt+0', () => app.quit())

  setInterval(() => {
    const parts = app.getAppMetrics()
    const memoryMb = Math.round(parts.reduce((sum, part) => sum + part.memory.workingSetSize, 0) / 1024)
    const cpu = parts.reduce((sum, part) => sum + part.cpu.percentCPUUsage, 0)
    log({ did: 'idle', memoryMb, cpuPercent: Number(cpu.toFixed(2)), processes: parts.length })
  }, 60_000)
})
