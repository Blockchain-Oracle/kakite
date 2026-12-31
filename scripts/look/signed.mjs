// The signed app, started invisibly and with a data folder of its own. Only this one may write into other apps: the Mac ties that to who signed it.
// Build it first: pnpm --filter @kakite/desktop app
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { macWindow, sleep } from './browser.mjs'

const APP = resolve(import.meta.dirname, '../../apps/desktop/dist/mac-arm64/Kakite.app')
const HOME = resolve(import.meta.dirname, '../../.data/signed')
const PORT = 9556
const PATIENCE = 60

const isOpen = () =>
  fetch(`http://127.0.0.1:${PORT}/json/list`).then(
    async (answer) => (await answer.json()).some(({ url }) => url.startsWith('kakite://app/over')),
    () => false,
  )

/** Through the Mac itself (`open`), or it would count as part of whoever started it and have their permissions. */
export async function openSigned() {
  mkdirSync(HOME, { recursive: true })
  if (!(await isOpen()))
    execFileSync('open', [
      '-n',
      '-g',
      APP,
      '--args',
      '--quiet',
      `--user-data-dir=${HOME}`,
      `--remote-debugging-port=${PORT}`,
      '--use-fake-device-for-media-stream',
    ])
  for (let i = 0; i < PATIENCE && !(await isOpen()); i++) await sleep(250)
  const over = await macWindow(PORT, { width: 1440, height: 900 }, 'over')
  /** What a page of ours may ask the main program, asked from here. */
  const ask = (name, ...more) => over.run(`mac.ask(${JSON.stringify(name)}, ...${JSON.stringify(more)})`)
  return { ask, over, close: () => execFileSync('pkill', ['-f', `user-data-dir=${HOME}`]) }
}
