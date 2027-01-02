// Kakite's own window: the same five places as on the web. It's made when it's opened, and gone when it's closed.
import { app, BrowserWindow, nativeTheme, type BrowserWindowConstructorOptions } from 'electron'
import { isOurs, pageAt } from './pages.ts'
import { preload } from './preload.ts'
import { tell } from './tell.ts'
import { openInTheirs } from './their-browser.ts'

const SIZE = { width: 1160, height: 800, minWidth: 760, minHeight: 560 }
/** The page's own white and black, so nothing flashes before it's drawn. */
const PAPER = { light: '#d3e0dc', dark: '#232627' }

let window: BrowserWindow | undefined,
  /** It's being opened, and this is where it goes when it's there. */
  opening: string | undefined
export const kakiteWindow = () => window

/** Without a place it stays where it was, and a new one opens at Home. */
export function openWindow(path?: string) {
  if (opening) return void (opening = path ?? opening)
  if (window) {
    if (path) tell(window, 'go', path)
    return show(window)
  }
  opening = path ?? '/home'
  opens(pageAt('window', opening))
}
/** The notch's page started again, and its engine with it. A window that still read the old one would show old words and do nothing. */
export function readsItAgain() {
  if (window) window.webContents.reload()
  else if (opening) opens(pageAt('window', opening))
}
let opens: (address: string) => void = () => {}
/** The notch's page opens it. Only then can both read the same engine. */
export const opensWith = (open: typeof opens) => {
  opens = open
}
export const itsLook = () =>
  ({
    ...SIZE,
    show: false,
    title: 'Kakite',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 20, y: 20 },
    backgroundColor: PAPER[nativeTheme.shouldUseDarkColors ? 'dark' : 'light'],
    webPreferences: { preload, sandbox: true, contextIsolation: true, nodeIntegration: false },
  }) as const
/** It's there, and from here on it's ours to show and to close. */
export function takeWindow(made: BrowserWindow) {
  window = made
  stayInside(made)
  made.once('ready-to-show', () => {
    if (opening) tell(made, 'go', opening)
    opening = undefined
    show(made)
  })
  made.on('closed', () => {
    window = opening = undefined
    app.dock?.hide()
  })
}

/** The app they were in needs a moment to come back. */
const STEPS_ASIDE_MS = 350
/** So something can go into the app they were in before. The Mac gives the keyboard back to it. */
export async function stepAside(): Promise<boolean> {
  if (!window?.isFocused()) return false
  app.hide()
  await new Promise((aside) => {
    setTimeout(aside, STEPS_ASIDE_MS)
  })
  return true
}

/** It's in the Dock while its window is open, like any other app. */
function show(it: BrowserWindow) {
  if (quiet) return
  void app.dock?.show()
  if (it.isMinimized()) it.restore()
  it.show()
  app.focus({ steal: true })
}
/** For our own checks: everything works, and nothing comes on the screen. */
declare const KAKITE_TRY: string
/** Opened by one of our tests, which looks at exactly this one. */
export const isOnlyLookedAt = process.argv.includes('--quiet')
export const quiet = isOnlyLookedAt || KAKITE_TRY !== ''
/** An app built only to try an update keeps its things in a folder of its own, also after it has started itself again. */
// A folder named by whoever starts it goes first, so two of them can run beside each other.
if (KAKITE_TRY && !app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', KAKITE_TRY)

/** No page of ours ever leads somewhere else. A link to the outside opens in their own browser. */
export function stayInside(
  { webContents: page }: BrowserWindow,
  /** Kakite's own window opens from here, and looks like that. A page has only one place that says what opens. */
  ours?: () => BrowserWindowConstructorOptions,
) {
  page.on('will-navigate', (going) => {
    if (!isOurs(going.url)) going.preventDefault()
  })
  page.setWindowOpenHandler(({ url }) => {
    if (ours && isOurs(url)) return { action: 'allow', outlivesOpener: true, overrideBrowserWindowOptions: ours() }
    if (url.startsWith('https://')) void openInTheirs(url)
    return { action: 'deny' }
  })
}
