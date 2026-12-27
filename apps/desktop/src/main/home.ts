// The one ordinary window: what you signed, Read to me, Videos, settings, and the first run.
import { join } from 'node:path'
import { app, BrowserWindow, powerSaveBlocker, screen, shell } from 'electron'
import { PRODUCT_NAME } from '@app/core/constants/product'
import type { Place } from '@app/core/mac/contract'
import { pageUrl } from './origin'
import { panelWindow } from './panel'
import { tell } from './tell'

const SIZE = { width: 1120, height: 800 }
/** Half of a small laptop's screen, so it can stand beside another app. */
const LEAST = { width: 640, height: 560 }
/** The first run lies low and wide. The panel hangs over its middle, right above the box the words go into. */
const START = { width: 1180, height: 440 }
const GAP = 24

let home: BrowserWindow | undefined
let isQuitting = false
/** Set while a video is being read. */
let awake: number | undefined

app.on('before-quit', () => (isQuitting = true))

export const homeWindow = () => home
/** Someone could be using it, or it's in the middle of something. */
export const isHomeOpen = () => awake !== undefined || Boolean(home?.isVisible())

/** Reading a long video goes on with the window closed, and the Mac doesn't doze off in the middle of it. */
export function keepReading(isOn: boolean, done?: string) {
  if (isOn) awake ??= powerSaveBlocker.start('prevent-app-suspension')
  else if (awake !== undefined) {
    powerSaveBlocker.stop(awake)
    awake = undefined
  }
  if (done && !home?.isFocused()) tell('videoRead', done, panelWindow())
}

function boundsFor(place: Place) {
  const { workArea } = screen.getPrimaryDisplay()
  const isStart = place === 'start'
  const wanted = isStart ? START : SIZE
  const width = Math.min(wanted.width, workArea.width - GAP * 2)
  const height = Math.min(wanted.height, workArea.height - GAP * 2)
  const x = workArea.x + Math.round((workArea.width - width) / 2)
  const y = isStart ? workArea.y + workArea.height - height - GAP : workArea.y + Math.round((workArea.height - height) / 2)
  return { x, y, width, height }
}

function openAt(place: Place) {
  const window = new BrowserWindow({
    ...boundsFor(place),
    title: PRODUCT_NAME,
    show: false,
    resizable: place !== 'start',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 20, y: 20 },
    backgroundColor: '#ffffff',
    webPreferences: { preload: join(import.meta.dirname, '../preload/index.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  })
  if (place !== 'start') window.setMinimumSize(LEAST.width, LEAST.height)
  window.once('ready-to-show', () => window.show())
  window.on('close', (event) => {
    if (awake === undefined || isQuitting) return
    event.preventDefault()
    window.hide()
    app.setActivationPolicy('accessory')
  })
  window.on('closed', () => {
    home = undefined
    app.setActivationPolicy('accessory')
  })
  void window.loadURL(`${pageUrl('index')}#${place}`)
  return window
}

let isStarting = false

export function openHome(place: Place = 'kept') {
  // It has a place in the Dock only while its window is open.
  if (!home?.isVisible()) app.setActivationPolicy('regular')
  if (!home) {
    isStarting = place === 'start'
    home = openAt(place)
    return
  }
  if (isStarting && place !== 'start') {
    // The first run is over: the same window grows into the ordinary one.
    isStarting = false
    home.setResizable(true)
    home.setBounds(boundsFor(place), true)
    home.setMinimumSize(LEAST.width, LEAST.height)
  }
  tell('go', place, home)
  home.show()
}

const LEAVES = new Set(['https:', 'mailto:'])

/** A link on our screens opens in the person's own browser or mail app. Nothing else ever loads inside ours. */
export function openOutside(url: string) {
  const address = URL.parse(url)
  if (address && LEAVES.has(address.protocol)) void shell.openExternal(address.href)
}
