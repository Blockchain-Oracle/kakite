// Signing in happens in their own browser: Google and Apple only do it there, and often they're signed in there already.
import { createHash, randomBytes } from 'node:crypto'
import { CAME_BACK_APP } from '@kakite/core/apps/app'
import { COMES_BACK, LOCK, OPEN_APP, PASS, SECRET_LASTS_MIN, type Pass } from '@kakite/core/device/hand-over'
import { app } from 'electron'
import { tell } from './tell.ts'
import { openInTheirs } from './their-browser.ts'
import { kakiteWindow, openWindow } from './window.ts'

declare const KAKITE_SERVER: string

const SECRET_BYTES = 32

/** By their locks. They can press it twice, and then go on in the older page. */
const waiting = new Map<string, { secret: string; at: number }>()
let brought: Pass | 'too-late' | null = null
/** What an app's page gave them. Our server only takes it from whoever began it. */
let broughtApp: string | null = null
const MOST_BROUGHT = 8_000

export function openBrowser() {
  const secret = randomBytes(SECRET_BYTES).toString('base64url'),
    lock = createHash('sha256').update(secret).digest('base64url')
  waiting.set(lock, { secret, at: Date.now() })
  void openInTheirs(`${KAKITE_SERVER}${OPEN_APP}?${LOCK}=${lock}`)
}
/** They skipped it, or came in another way. A page that's still open there can't change who's here later. */
export const stopBrowser = () => {
  waiting.clear()
}

/** Said before the app is ready: the link can be what opens it. Any page can call it, so only what we're waiting for is taken. */
export function hearBrowser() {
  app.on('open-url', (event, address) => {
    event.preventDefault()
    if (address.startsWith(`${CAME_BACK_APP}?`) && address.length < MOST_BROUGHT) {
      broughtApp = address.slice(CAME_BACK_APP.length + 1)
      void app.whenReady().then(() => {
        openWindow()
        tell(kakiteWindow(), 'appBack', null)
      })
      return
    }
    const said = new URLSearchParams(address.startsWith(`${COMES_BACK}?`) ? address.slice(COMES_BACK.length) : ''),
      pass = said.get(PASS)
    if (pass) {
      const lock = said.get(LOCK) ?? '',
        mine = waiting.get(lock)
      brought = mine && Date.now() - mine.at < SECRET_LASTS_MIN * 60_000 ? { pass, secret: mine.secret } : 'too-late'
      waiting.delete(lock)
    }
    void app.whenReady().then(() => {
      openWindow()
      if (brought) tell(kakiteWindow(), 'cameBack', null)
    })
  })
}
export const takeApp = () => {
  const it = broughtApp
  broughtApp = null
  return it
}
/** Only a real page, and never a file or another program. */
export const openPage = (to: string) => {
  if (URL.parse(to)?.protocol === 'https:') void openInTheirs(to)
}
export const takePass = () => {
  const it = brought
  brought = null
  return it
}
