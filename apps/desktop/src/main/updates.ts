// New versions arrive by themselves and wait for a quiet moment: never in the middle of a sentence.
import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { Update } from '@app/core/mac/contract'
import { tell } from './tell'

const LOOK_EVERY_MS = 6 * 3_600_000
/** Long enough that nobody was about to use it. */
const QUIET_MS = 20 * 60_000

let state: Update = { step: 'none' }
let isBusy = false
let quiet: ReturnType<typeof setTimeout> | undefined

export const updateState = () => state
const change = (next: Update) => {
  state = next
  tell('update', next)
}

export const updateNow = () => autoUpdater.quitAndInstall(true, true)

function waitForQuiet(hasWindow: () => boolean) {
  clearTimeout(quiet)
  if (state.step !== 'ready' || isBusy) return
  quiet = setTimeout(() => (isBusy || hasWindow() ? waitForQuiet(hasWindow) : updateNow()), QUIET_MS)
}

let onQuiet = () => {}
export function setBusy(isOn: boolean) {
  isBusy = isOn
  onQuiet()
}

export const checkForUpdate = async () => {
  if (!app.isPackaged || state.step === 'ready') return
  change({ step: 'looking' })
  await autoUpdater.checkForUpdates().catch(() => change({ step: 'failed' }))
}

export function keepUpToDate(hasWindow: () => boolean) {
  if (!app.isPackaged) return
  onQuiet = () => waitForQuiet(hasWindow)
  autoUpdater.logger = null
  autoUpdater.on('update-not-available', () => change({ step: 'none' }))
  autoUpdater.on('error', () => change({ step: 'failed' }))
  autoUpdater.on('update-downloaded', ({ version }) => {
    change({ step: 'ready', version })
    onQuiet()
  })
  void checkForUpdate()
  setInterval(() => void checkForUpdate(), LOOK_EVERY_MS)
}
