// Keeps the app new. A newer one is fetched quietly, and goes in when nobody is using Kakite. The Mac itself checks that it's from us first.
import { MAC_NEWS, WHATS_NEW } from '@kakite/core/device/mac-app'
import { app, autoUpdater, dialog, powerMonitor } from 'electron'
import { keep, kept } from './kept.ts'
import { isOnlyLookedAt, quiet } from './window.ts'

declare const KAKITE_SERVER: string

const FIRST_LOOK_MS = 20_000,
  LOOKS_EVERY_MS = 4 * 3_600_000
/** After a lost connection: it goes on where it stopped. Anything else waits for the next look, because it may fetch all of it again, on their data. */
const AGAIN_AFTER_MS = 600_000,
  LOST_CONNECTION = 'NSURLErrorDomain'
/** Once it's here, it waits for a moment when nobody has touched this Mac for so long. */
const NOBODY_FOR_S = 180,
  LOOKS_FOR_A_MOMENT_EVERY_MS = 1_000
/** Going in takes seconds. If Kakite is still here after this, it didn't work, and can be tried again. */
const GOES_IN_WITHIN_MS = 60_000

let ready: string | undefined,
  wanted = false,
  wentAt = -Infinity
export const newKakite = () => ready ?? null

const look = () => {
  if (!ready) autoUpdater.checkForUpdates()
}

/** `isBusy`: they're signing, or words of theirs wait for a place. Nothing goes in then, whoever asked. `isThere`: something of ours can be seen, so it doesn't go away by itself. */
export function keepNew(
  { isBusy, isThere }: { isBusy: () => boolean; isThere: () => boolean },
  tell: (version: string) => void,
) {
  // Built here, it isn't packed or signed, so nothing can go in. And one that's only opened for a test never swaps itself for another.
  if (!app.isPackaged || isOnlyLookedAt) return
  autoUpdater.setFeedURL({ url: KAKITE_SERVER + MAC_NEWS, serverType: 'json' })
  let again: NodeJS.Timeout | undefined
  // No internet, or our server is away. Nobody has to know.
  autoUpdater.on('error', (error) => {
    console.error('couldn’t look for a new Kakite:', error.message)
    clearTimeout(again)
    if ('domain' in error && error.domain === LOST_CONNECTION) again = setTimeout(look, AGAIN_AFTER_MS)
  })
  autoUpdater.on('update-downloaded', (_event, _notes, version) => {
    ready = version
    tell(version)
    setInterval(() => {
      if (!isBusy() && (wanted || (!isThere() && powerMonitor.getSystemIdleTime() >= NOBODY_FOR_S))) goIn()
    }, LOOKS_FOR_A_MOMENT_EVERY_MS)
  })
  setTimeout(look, FIRST_LOOK_MS)
  setInterval(look, LOOKS_EVERY_MS)
}
/** They pressed it. If they're signing, it goes in right after. */
export const startAgain = () => {
  wanted = true
}
function goIn() {
  if (performance.now() - wentAt < GOES_IN_WITHIN_MS) return
  wentAt = performance.now()
  // Nobody asked, so no window comes up either.
  keep({ opensQuietly: !wanted })
  wanted = false
  autoUpdater.quitAndInstall()
}

/** Said at every start. Remembers which one this is, so what's new can be told once. */
export function hasStarted(): { opensQuietly: boolean } {
  const { version, opensQuietly = false } = kept(),
    now = app.getVersion()
  if (version !== now) keep({ version: now, ...(version && WHATS_NEW[now] && { tells: now }) })
  if (opensQuietly) keep({ opensQuietly: false })
  return { opensQuietly }
}
export const whatsNew = () => WHATS_NEW[kept().tells ?? ''] ?? null
export const knowsWhatsNew = () => keep({ tells: undefined })

/** Opened right out of the download, a new one could never go in. True: it moves over and opens again from there. */
export async function movesIn(): Promise<boolean> {
  if (!app.isPackaged || quiet || KAKITE_SERVER.startsWith('http:') || app.isInApplicationsFolder()) return false
  const { response } = await dialog.showMessageBox({
    message: 'Shall I move into your Applications?',
    detail: 'There I can keep myself new. I open again by myself.',
    buttons: ['Move', 'Not now'],
    defaultId: 0,
    cancelId: 1,
  })
  // It throws when it can't. Then it goes on from here.
  try {
    return response === 0 && app.moveToApplicationsFolder()
  } catch (error) {
    console.error('couldn’t move:', error)
    return false
  }
}
