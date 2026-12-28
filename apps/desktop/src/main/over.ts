// Kakite over the screen. Its window is clear and bigger than the shape in it, and clicks beside the shape go to the app underneath.
// It never becomes the app in front, so the cursor stays where they were writing.
import { BrowserWindow, screen, type Display } from 'electron'
import type { Tells, Told, Top } from '../contract.ts'
import { keep, kept } from './kept.ts'
import { housings, keepInBackground } from './mac.ts'
import { pageAt } from './pages.ts'
import { preload } from './preload.ts'
import { tell } from './tell.ts'
import { quiet, stayInside } from './window.ts'

const ROOM = { width: 760, height: 720 }
/** From its middle to the side of the screen, so all of it stays on there. */
const HALF_OF_IT = 320
/** This near the middle, it goes back under the camera. */
const BACK_WITHIN = 70

let over: BrowserWindow | undefined
export const overWindow = () => over
/** What it does here is worth nothing before its page is there. */
let ready: Promise<void> | undefined

export function makeOver() {
  const made = over = new BrowserWindow({
    ...ROOM, show: false, type: 'panel', focusable: false, acceptFirstMouse: true, frame: false, transparent: true, hasShadow: false, resizable: false, movable: false,
    // Or the Mac pushes it down, under the menu bar.
    enableLargerThanScreen: true,
    // Or apps that arrange windows take it for an ordinary one.
    roundedCorners: false,
    // It has to be drawn before anybody sees it.
    webPreferences: { preload, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  })
  // Anything lower is behind the Dock.
  made.setAlwaysOnTop(true, 'screen-saver', 1)
  // Said once: over every desktop, and over an app that fills the screen.
  made.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  made.setHiddenInMissionControl(true)
  made.setIgnoreMouseEvents(true, { forward: true })
  stayInside(made)
  ready = Promise.all([keepInBackground(made).catch(() => false), made.loadURL(pageAt('over'))]).then(() => {})
  return ready
}

async function topOf({ id, bounds, workArea }: Display, aside: number): Promise<Top> {
  // Beside the camera there's only the edge of the screen to hang from.
  if (aside) return { width: 0, height: 0 }
  const housing = (await housings().catch(() => [])).find((one) => one.screen === id)
  return housing ? { width: housing.width, height: housing.height } : { width: 0, height: Math.min(1, workArea.y - bounds.y) }
}

/** Down from the top of the screen they're working on, and then it's told. */
export async function comeDown() {
  await ready
  its = undefined
  return topOf(itsDisplay(), put(kept().aside))
}
let its: Display | undefined, from: number | undefined
const itsDisplay = () => (its ??= screen.getDisplayNearestPoint(screen.getCursorScreenPoint()))

/** This far from the middle of the screen it's on, and never over its side. Says how far it became. */
function put(aside: number) {
  const { x, y, width } = itsDisplay().bounds, most = Math.max(0, width / 2 - HALF_OF_IT), far = Math.round(Math.min(most, Math.max(-most, aside)))
  over?.setBounds({ x: Math.round(x + (width - ROOM.width) / 2) + far, y, ...ROOM })
  return far
}

/** Your picture was over what you're answering, so you push it aside. */
export async function pushAside(by: number, letGo: boolean): Promise<Top> {
  from ??= kept().aside
  const wanted = from + by
  if (!letGo) return topOf(itsDisplay(), put(wanted))
  from = undefined
  const aside = put(Math.abs(wanted) < BACK_WITHIN ? 0 : wanted)
  keep({ aside })
  return topOf(itsDisplay(), aside)
}
export const tellOver = <Name extends keyof Tells>(name: Name, what: Told[Name]) => tell(over, name, what)

/** It goes back up first, and then the window goes. */
const GOES_UP_MS = 420
let going: ReturnType<typeof setTimeout> | undefined
export function setShown(on: boolean) {
  clearTimeout(going)
  if (on) { if (!quiet) over?.showInactive(); return }
  setTouch(false)
  going = setTimeout(() => over?.hide(), GOES_UP_MS)
}
export const setTouch = (on: boolean) => over?.setIgnoreMouseEvents(!on, { forward: true })

export function setTyping(on: boolean) {
  if (!over) return
  over.setFocusable(on)
  if (on) over.focus()
}
