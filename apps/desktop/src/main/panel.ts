// The panel that hangs from the camera, over every app. It can be clicked, but never becomes the app in front,
// so the cursor stays where the person was writing. The window is clear and bigger than what's drawn in it:
// clicks beside the drawing go to the app underneath.
import { join } from 'node:path'
import { BrowserWindow, type Display, screen } from 'electron'
import type { Mode, ScreenNow, Spot } from '@app/core/mac/contract'
import { housings, keepInBackground } from './mac'
import { pageUrl } from './origin'
import { changeSettings, settings } from './settings'
import { hideSpots, showSpots } from './spots'
import { tell } from './tell'

const ROOM = { width: 920, height: 760 }
const HOUR_MS = 3_600_000
/** How close to an edge a dragged panel has to be let go of to belong to that side. */
const SIDE = 1 / 3

/** How near a video has to be carried before the panel opens for it, and how far away it closes again. */
const NEAR = { across: 300, down: 170 }
const FAR = { across: 380, down: 330 }
const LOOK_MS = 60
/** The video lands a moment after the mouse was let go. */
const LANDS_MS = 500

let panel: BrowserWindow | undefined
let mode: Mode = 'resting'
let on: Display | undefined
let hiddenUntil: ReturnType<typeof setTimeout> | undefined
let held: { x: number; y: number; from: { x: number; y: number } } | undefined

export const isPanel = (id: number) => panel?.webContents.id === id
export const panelMode = () => mode

export async function createPanel() {
  panel = new BrowserWindow({
    ...ROOM,
    type: 'panel',
    focusable: false,
    acceptFirstMouse: true,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    show: false,
    enableLargerThanScreen: true, // Otherwise macOS pushes it down below the menu bar.
    roundedCorners: false, // Otherwise window managers treat it as an ordinary window.
    webPreferences: { preload: join(import.meta.dirname, '../preload/index.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  })
  panel.setAlwaysOnTop(true, 'screen-saver', 1) // Lower levels sit under the Dock.
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  panel.setHiddenInMissionControl(true)
  panel.setIgnoreMouseEvents(true, { forward: true })
  panel.setContentProtection(settings().hiddenFromSharing)
  await keepInBackground(panel).catch(() => false)
  await panel.loadURL(pageUrl('panel'))
  await placePanel(screen.getPrimaryDisplay())
  panel.showInactive()

  // Set again after a display comes, goes or changes size, and after sleep moved everything.
  const again = () => void placePanel(screen.getAllDisplays().find(({ id }) => id === on?.id) ?? screen.getPrimaryDisplay())
  screen.on('display-added', again)
  screen.on('display-removed', again)
  screen.on('display-metrics-changed', again)
}

const placeOf = ({ bounds, workArea }: Display, spot: Spot) => {
  const left = spot.endsWith('-left') ? bounds.x : spot.endsWith('-right') ? bounds.x + bounds.width - ROOM.width : Math.round(bounds.x + (bounds.width - ROOM.width) / 2)
  return { x: left, y: spot.startsWith('top') ? bounds.y : workArea.y + workArea.height - ROOM.height }
}

export async function screenNow(): Promise<ScreenNow> {
  const display = on ?? screen.getPrimaryDisplay()
  const { spot } = settings()
  const housing = spot === 'top' ? (await housings().catch(() => [])).find((one) => one.display === display.id) : undefined
  return { housing: housing && { width: housing.width, height: housing.height }, menuBar: display.workArea.y - display.bounds.y, spot }
}

async function placePanel(display: Display) {
  on = display
  const { x, y } = placeOf(display, settings().spot)
  panel?.setBounds({ x, y, ...ROOM })
  tell('screen', await screenNow(), panel)
}

/** To the screen they're working on. Never while something is open: it would run away from under their eyes. */
export async function followScreen() {
  const wanted = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  if (mode === 'resting' && wanted.id !== on?.id) await placePanel(wanted)
}

export function catchPointer(isOn: boolean) {
  panel?.setIgnoreMouseEvents(!isOn, { forward: true })
}

let carrying: ReturnType<typeof setInterval> | undefined
let isWaiting = false

function waitForVideo(isNear: boolean) {
  if (isNear === isWaiting) return
  isWaiting = isNear
  catchPointer(isNear)
  tell('video', isNear ? 'near' : 'gone', panel)
}

const isVideoNear = () => {
  if (!panel?.isVisible() || !on) return false
  const { x, y } = screen.getCursorScreenPoint()
  const { spot } = settings()
  const place = panel.getBounds()
  const middle = spot.endsWith('-left') ? place.x : spot.endsWith('-right') ? place.x + place.width : place.x + place.width / 2
  const edge = spot.startsWith('top') ? place.y : place.y + place.height
  const reach = isWaiting ? FAR : NEAR
  return Math.abs(x - middle) < reach.across && Math.abs(y - edge) < reach.down
}

/** Someone picked up a video on this Mac. The panel only opens when it's brought here, and never in the middle of signing. */
export function followVideo(isCarried: boolean) {
  clearInterval(carrying)
  if (isCarried && mode === 'resting') carrying = setInterval(() => waitForVideo(isVideoNear()), LOOK_MS)
  else setTimeout(() => waitForVideo(false), LANDS_MS)
}

export function setMode(next: Mode) {
  if (next === mode) return
  const wasTyping = mode === 'typing'
  mode = next
  if (next === 'typing') {
    panel?.setFocusable(true)
    panel?.focus()
  } else if (wasTyping) {
    // The keyboard goes back to the app they came from.
    panel?.blur()
    panel?.setFocusable(false)
  }
}

const nearestSpot = ({ bounds }: Display, x: number, y: number): Spot => {
  const across = (x - bounds.x) / bounds.width
  const side = across < SIDE ? '-left' : across > 1 - SIDE ? '-right' : ''
  return `${y - bounds.y < bounds.height / 2 ? 'top' : 'bottom'}${side}`
}

/** Moves with the pointer, shows the six places it can hang, and settles in the nearest. */
export async function drag({ x, y, isOver }: { x: number; y: number; isOver: boolean }) {
  if (!panel) return
  held ??= { x, y, from: panel.getBounds() }
  panel.setPosition(Math.round(held.from.x + x - held.x), Math.round(held.from.y + y - held.y))
  const display = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) })
  const spot = nearestSpot(display, x, y)
  if (!isOver) return showSpots(display, spot)
  held = undefined
  void hideSpots()
  changeSettings({ spot })
  await placePanel(display)
}

export const replacePanel = () => placePanel(on ?? screen.getPrimaryDisplay())
export const hideFromSharing = (isHidden: boolean) => panel?.setContentProtection(isHidden)

export function hideForAnHour() {
  clearTimeout(hiddenUntil)
  hiddenUntil = setTimeout(showPanel, HOUR_MS)
  panel?.hide()
}

export function showPanel() {
  clearTimeout(hiddenUntil)
  hiddenUntil = undefined
  if (!panel?.isVisible()) panel?.showInactive()
}
export const isHidden = () => hiddenUntil !== undefined
export const panelWindow = () => panel
