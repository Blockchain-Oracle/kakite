// The Mac's permission to write in other apps. It's never asked for before they want it, and each version asks in its own way.
import { setTimeout as sleep } from 'node:timers/promises'
import { app, nativeImage, shell, type WebContents } from 'electron'
import { join } from 'node:path'
import type { Asks } from '../contract.ts'
import { keep } from './kept.ts'
import { mayType } from './mac.ts'

const LIST = 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_Accessibility'
const CAMERA_LIST = 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_Camera'
const MIC_LIST = 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_Microphone'
export const openCameraSwitch = () => void shell.openExternal(CAMERA_LIST)
export const openMicSwitch = () => void shell.openExternal(MIC_LIST)
const LOOK_EVERY_MS = 1_000

export function asks(version = process.getSystemVersion()): Asks {
  const [big = 0, small = 0] = version.split('.').map(Number)
  if (big < 27) return { list: 'Accessibility', how: 'drag' }
  if (big === 27 && small < 3) return { list: 'Device Control and Data Access', how: 'drag' }
  return { list: 'System & App Protection Override', how: 'plus' }
}

let round = 0
export const stopAsking = () => {
  round++
}

/** Opens their list, and looks until Kakite is switched on. */
export function letMe(allowed: () => void): Asks {
  const mine = ++round
  keep({ types: true })
  void shell.openExternal(LIST)
  void (async () => {
    while (mine === round) {
      if (await mayType(process.pid).catch(() => false)) {
        if (mine === round) {
          round++
          allowed()
        }
        return
      }
      await sleep(LOOK_EVERY_MS)
    }
  })()
  return asks()
}

/** Our app itself, as if it was taken out of the Applications folder. */
export function dragOurselves(page: WebContents) {
  const inside = app.getPath('exe'),
    ourselves = inside.slice(0, inside.indexOf('.app/') + '.app'.length)
  page.startDrag({ file: ourselves, icon: nativeImage.createFromPath(join(app.getAppPath(), 'build/drag.png')) })
}
