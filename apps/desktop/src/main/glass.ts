// A clear window over the whole screen that never catches the mouse, except while they draw round something. On it: a thin line round what Kakite is looking at, and what it draws.
import type { Box, Placed } from '@kakite/core/asking/seeing'
import { BrowserWindow, screen, type Display } from 'electron'
import type { Glass } from '../contract.ts'
import { keepInBackground } from './mac.ts'
import { pageAt } from './pages.ts'
import { preload } from './preload.ts'
import { tell } from './tell.ts'
import { quiet, stayInside } from './window.ts'

/** What was drawn goes softly, and then the window goes. */
const FADES_MS = 300

let glass: BrowserWindow | undefined,
  ready: Promise<void> | undefined,
  its: Display | undefined,
  now: Glass = { width: 0, height: 0, marks: [], isPen: false },
  /** In the screen's own points: which screen it is can change with what else is drawn. */ held: Glass['held']
export const glassNow = () => now

/** Made the first time it's needed. Most days nobody asks for a drawing. */
function made() {
  if (glass && !glass.isDestroyed()) return glass
  const it = (glass = new BrowserWindow({
    show: false,
    type: 'panel',
    focusable: false,
    acceptFirstMouse: true,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    enableLargerThanScreen: true,
    roundedCorners: false,
    webPreferences: {
      preload,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  }))
  // Just under Kakite itself, and over everything else.
  it.setAlwaysOnTop(true, 'screen-saver', 0)
  it.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  it.setHiddenInMissionControl(true)
  it.setIgnoreMouseEvents(true)
  stayInside(it)
  ready = Promise.all([keepInBackground(it).catch(() => false), it.loadURL(pageAt('glass'))]).then(() => {})
  return it
}

const isEmpty = ({ looksAt, marks, isPen, held: words }: Glass) => !looksAt && !marks.length && !isPen && !words
let going: ReturnType<typeof setTimeout> | undefined

async function show(change: Partial<Glass>) {
  const before = now
  now = {
    ...now,
    ...change,
    held: held && { ...held, lines: held.lines.map(here) },
    ...(its && { width: its.bounds.width, height: its.bounds.height }),
  }
  if (isEmpty(now) && isEmpty(before)) return
  const it = made()
  await ready
  if (it.isDestroyed()) return
  clearTimeout(going)
  it.setIgnoreMouseEvents(!now.isPen)
  tell(it, 'glass', now)
  if (isEmpty(now)) {
    going = setTimeout(() => {
      if (!it.isDestroyed()) it.hide()
    }, FADES_MS)
    return
  }
  if (its) it.setBounds(its.bounds)
  if (!quiet && !it.isVisible()) it.showInactive()
}

const rect = ([x, y, width, height]: Box) => ({
  x: Math.round(x),
  y: Math.round(y),
  width: Math.round(width),
  height: Math.round(height),
})
/** From the screen's own points to this window's. */
const here = ([x, y, w, h]: Box): Box => [x - (its?.bounds.x ?? 0), y - (its?.bounds.y ?? 0), w, h]
/** On the screen that has most of it. */
function over(frame: Box) {
  its = screen.getDisplayMatching(rect(frame))
}

export const looksAt = (frame: Box | undefined) => {
  if (frame) over(frame)
  return show({ looksAt: frame && here(frame) })
}
/** `marks` stand where they belong on the screen, and so do the `words` and the `ink` that are there. */
export function draw(marks: Placed[], frame: Box, { words, ink }: { words: Box[]; ink: Box[] }, stays: boolean) {
  const old = stays ? now.marks : []
  over(frame)
  return show({
    looksAt: undefined,
    isPen: false,
    words: words.map(here),
    ink: ink.map(here),
    marks: [
      ...old,
      ...marks.map(({ box, from, ...mark }) => ({
        ...mark,
        ...(box && { box: here(box) }),
        ...(from && { from: { ...from, x: from.x - its!.bounds.x, y: from.y - its!.bounds.y } }),
      })),
    ],
  })
}
/** The words they selected, marked where they stand. */
export function holds(next: Glass['held']) {
  held = next
  // What's looked at or drawn on says which screen it is. Without that, they do.
  if (next?.lines[0] && !now.looksAt && !now.marks.length && !now.isPen) over(next.lines[0])
  return show({})
}
export const wipe = () => show({ marks: [], isPen: false, looksAt: undefined })

/** They draw round something themselves. */
export function pen(on: boolean, where: Display) {
  if (on) its = where
  return show({ isPen: on, ...(on && { marks: [] }) })
}
/** Their own line, as they drew it. */
export const drewRound = (path: string) => show({ isPen: false, marks: [{ how: 'pen', path }] })
/** Where that is on the screen. */
export const onScreen = ([x, y, w, h]: Box): Box => [x + (its?.bounds.x ?? 0), y + (its?.bounds.y ?? 0), w, h]
