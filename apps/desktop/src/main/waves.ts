// Whether the camera may wait for a wave: never while the Mac is locked or asleep, or an app people call in has the microphone.
import { powerMonitor } from 'electron'
import { callingApp } from './calls'
import { panelWindow } from './panel'
import { settings } from './settings'
import { tell } from './tell'

const away = new Set<'asleep' | 'locked'>()

export const mayWait = () => settings().waves && away.size === 0 && callingApp() === undefined
export const tellWaiting = () => tell('mayWait', mayWait(), panelWindow())

const turn = (what: 'asleep' | 'locked', isOn: boolean) => () => {
  if (isOn) away.add(what)
  else away.delete(what)
  tellWaiting()
}

export function watchAway() {
  powerMonitor.on('suspend', turn('asleep', true))
  powerMonitor.on('resume', turn('asleep', false))
  powerMonitor.on('lock-screen', turn('locked', true))
  powerMonitor.on('unlock-screen', turn('locked', false))
}
