// Kakite over the screen. Its window is clear and bigger than the shape in it, and clicks beside the shape go to the app underneath.
// It never becomes the app in front, so the cursor stays where they were writing.
import { BrowserWindow, screen, type Display } from 'electron'
import type { Selected, Tells, Told, Top } from '../contract.ts'
import { keep, kept } from './kept.ts'
import { housings, keepInBackground } from './mac.ts'
import { pageAt } from './pages.ts'
import { preload } from './preload.ts'
import { tell } from './tell.ts'
import { itsLook, opensWith, quiet, readsItAgain, stayInside, takeWindow } from './window.ts'

/** With room beside the shape for what goes on meanwhile. */
const ROOM = { width: 1100, height: 720 }
/** From its middle to the side of the screen, so all of it stays on there. */
const HALF_OF_IT = 320
/** This near the middle, it goes back under the camera. */
const BACK_WITHIN = 70

let over: BrowserWindow | undefined
/** What it does here is worth nothing before its page is there. */
let ready: Promise<void> | undefined

export function makeOver() {
  const made = (over = new BrowserWindow({
    ...ROOM,
    show: false,
    type: 'panel',
    focusable: false,
    acceptFirstMouse: true,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    // Or the Mac pushes it down, under the menu bar.
    enableLargerThanScreen: true,
    // Or apps that arrange windows take it for an ordinary one.
    roundedCorners: false,
    // It has to be drawn before anybody sees it.
    webPreferences: {
      preload,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  }))
  // Anything lower is behind the Dock.
  made.setAlwaysOnTop(true, 'screen-saver', 1)
  // Said once: over every desktop, and over an app that fills the screen.
  made.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  made.setHiddenInMissionControl(true)
  made.setIgnoreMouseEvents(true, { forward: true })
  stayInside(made, itsLook)
  opensTheWindow(made)
  ready = Promise.all([keepInBackground(made).catch(() => false), made.loadURL(pageAt('over'))]).then(() => {})
  return ready
}

/** Kakite's window belongs to this page, and reads the engine that lives in here. */
function opensTheWindow(made: BrowserWindow) {
  const { webContents: page } = made
  page.on('did-create-window', takeWindow)
  opensWith((address) => void ready?.then(() => tellOver('opens', address)))
  let hasBegun = false
  page.on('did-finish-load', () => {
    if (hasBegun) readsItAgain()
    hasBegun = true
  })
  page.on('render-process-gone', (_, { reason }) => {
    if (reason !== 'clean-exit') page.reload()
  })
}

async function topOf({ id, bounds, workArea }: Display, far: number): Promise<Top> {
  const its = stands ? { aside: middleOf(bounds) + far - middleOf(stands === 'call' ? workArea : bounds) } : {}
  // Beside the camera there's only the edge of the screen to hang from.
  if (far) return { width: 0, height: 0, ...its }
  const housing = (await housings().catch(() => [])).find((one) => one.screen === id)
  return housing
    ? { width: housing.width, height: housing.height, ...its }
    : { width: 0, height: Math.min(1, workArea.y - bounds.y), ...its }
}
const middleOf = ({ x, width }: { x: number; width: number }) => x + width / 2

/** Down from the top of the screen they're working on, and then it's told. It keeps clear of what they're pointing at. */
export async function comeDown(clear?: Selected['frame']) {
  await ready
  // The built-in camera stays above its own display when the user
  // clicks into a text box on a second monitor.
  const screens = screen.getAllDisplays()
  const builtIn = screens.find((display) => display.internal)
  its = builtIn && screens.length > 1 ? builtIn : undefined
  aside = put(clear ? besideThem([clear], kept().aside) : kept().aside)
  return topOf(itsDisplay(), aside)
}
/** How far it is from the middle now. Only what they push it to themselves is kept. */
let aside = 0

type Frame = NonNullable<Selected['frame']>
/** About as much as it takes up: while you sign, with an answer, and with one line. And the room it leaves. */
const SIGNING = { width: 400, height: 330 },
  NEXT = { card: { width: 440, height: 440 }, line: { width: 580, height: 96 } },
  LEAVES = 24
/** The nearest place along the edge where it's over as little of them as it can be. */
function besideThem(them: Frame[], wanted: number, { width: wide, height: high } = SIGNING) {
  const { x, y, width } = itsDisplay().bounds,
    half = wide / 2,
    middle = x + width / 2,
    most = Math.max(0, width / 2 - HALF_OF_IT)
  const under = them.filter((it) => it.y < y + high),
    covers = (far: number) =>
      under.reduce(
        (sum, it) =>
          sum + Math.max(0, Math.min(it.x + it.width, middle + far + half) - Math.max(it.x, middle + far - half)),
        0,
      )
  const places = [
    wanted,
    ...under.flatMap((it) => [it.x - LEAVES - half, it.x + it.width + LEAVES + half].map((at) => at - middle)),
    -most,
    most,
  ].filter((far) => Math.abs(far) <= most)
  return places.reduce((best, far) => {
    const less = covers(far) - covers(best)
    return less < -1 || (Math.abs(less) <= 1 && Math.abs(far - wanted) < Math.abs(best - wanted)) ? far : best
  }, wanted)
}
/** It goes there itself, so what it drew can be seen. Not kept: it's only for now. */
export async function keepClear(them: Frame[], next: 'line' | 'card'): Promise<Top | undefined> {
  const far = besideThem(them, aside, NEXT[next])
  if (far === aside) return undefined
  aside = put(far, true)
  return topOf(itsDisplay(), aside)
}
let its: Display | undefined, from: number | undefined
export const itsDisplay = () => (its ??= screen.getDisplayNearestPoint(screen.getCursorScreenPoint()))

/** What needs more of the screen than the shape: a timer that has ended, and somebody who signs to them. */
let rings = false,
  /** `call`: beside the call, and the Dock stays free. `mine`: on the lower edge of the screen, in front of it. */ stands:
    | 'call'
    | 'mine'
    | undefined
/** All of the screen they're on. Then it goes back to where it was. */
export async function ring(is: boolean, keys = false) {
  if (is === rings || !over) return
  rings = is
  if (is) {
    its = undefined
    over.setBounds(itsDisplay().bounds)
    if (!quiet) over.showInactive()
  } else aside = put(aside)
  setTouch(is)
  if (keys) setTyping(is)
}
/** So much of the screen that they can be put anywhere on it. */
export async function stand(is: typeof stands): Promise<Top> {
  stands = is
  aside = put(aside)
  return topOf(itsDisplay(), aside)
}
/** This far from the middle of the screen it's on, and never over its side. Says how far it became. */
function put(wanted: number, isSlow = false) {
  const {
      bounds,
      bounds: { x, y, width },
      workArea,
    } = itsDisplay(),
    most = Math.max(0, width / 2 - HALF_OF_IT),
    far = Math.round(Math.min(most, Math.max(-most, wanted)))
  if (rings) return far
  if (stands === 'mine') over?.setBounds(bounds)
  else if (stands)
    over?.setBounds({ x: workArea.x, y, width: workArea.width, height: workArea.y + workArea.height - y })
  else over?.setBounds({ x: Math.round(x + (width - ROOM.width) / 2) + far, y, ...ROOM }, isSlow)
  return far
}

/** Your picture was over what you're answering, so you push it aside. */
export async function pushAside(by: number, letGo: boolean): Promise<Top> {
  from ??= aside
  const wanted = from + by
  if (!letGo) return topOf(itsDisplay(), put(wanted))
  from = undefined
  aside = put(Math.abs(wanted) < BACK_WITHIN ? 0 : wanted)
  keep({ aside })
  return topOf(itsDisplay(), aside)
}
export const tellOver = <Name extends keyof Tells>(name: Name, what: Told[Name]) => tell(over, name, what)

/** Even at rest the small line is a target. The panel never takes focus. */
export function setShown(on: boolean) {
  if (!quiet && over && !over.isVisible()) over.showInactive()
  if (!on && !rings) setTouch(false)
}
export const setTouch = (on: boolean) => over?.setIgnoreMouseEvents(!on, { forward: true })

export function setTyping(on: boolean) {
  if (!over) return
  over.setFocusable(on)
  if (on) return over.focus()
  // Saying it can't have the keyboard doesn't take it away, and then Command and V would go to us. Blurring puts it behind, so it comes back up.
  if (over.isFocused()) {
    over.blur()
    over.showInactive()
  }
}
