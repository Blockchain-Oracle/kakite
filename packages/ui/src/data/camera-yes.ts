// Nobody signs before they've said yes to the camera, and that's asked in one place: the first visit. Whoever came in without it, because they
// typed or signed in somewhere new, sees that same page once, over the window. Nothing at the notch and nothing in the app ever asks again.
import { readLocal, writeLocal } from '../engine/local.ts'
import { newStore } from '@kakite/core/store'
import { device } from '../engine/device.ts'
import type { Engine } from '../engine/engine.ts'

type Asked = {
  no: () => void
  type: () => void
  /** After the yes, when nothing here waits for it by itself. */ yes?: () => void
}
export const yesAsked = newStore<Asked | undefined>(undefined)

export function askForYes(asked: Asked) {
  const { askInWindow } = device()
  if (!askInWindow) return yesAsked.set(asked)
  // The shape over the screen has no room for a page.
  asked.no()
  askAtNotch()
}

/** Both windows of the Mac app look at the same storage, also when one of them isn't open yet. */
export const AT_NOTCH = 'kakite-yes-asked-at-notch'
export function askAtNotch() {
  writeLocal(AT_NOTCH, String(Date.now()))
  device().askInWindow?.()
}
export function takeFromNotch(engine: Engine) {
  const is = Boolean(readLocal(AT_NOTCH))
  if (is) writeLocal(AT_NOTCH, '')
  return is && !engine.camera.now().yes
}
