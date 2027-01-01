// How Kakite looks on this device. It stays on the device, because a phone in bed and a computer at work aren't the same. Every page of Kakite wears it, and hears when another one changed it.
import { newState } from '@kakite/core/store'
import { LOOK_NAME, USUAL_LOOK, type Look } from './before.ts'

export const look = newState<Look>(USUAL_LOOK)
/** Nothing is read before it's needed: our server draws pages too, and has no such device. */
let isRead = false

function saved(): Look {
  try {
    return { ...USUAL_LOOK, ...JSON.parse(localStorage.getItem(LOOK_NAME) ?? '{}') }
  } catch {
    return USUAL_LOOK
  }
}
export function lookNow() {
  if (!isRead && typeof window !== 'undefined') {
    isRead = true
    look.change(saved())
  }
  return look.now()
}

function wear({ theme, letters, still }: Look) {
  const page = document.documentElement
  if (theme === 'device') delete page.dataset.theme
  else page.dataset.theme = theme
  page.dataset.letters = letters
  if (still) page.dataset.still = ''
  else delete page.dataset.still
}

export function setLook(change: Partial<Look>) {
  const next = { ...lookNow(), ...change }
  wear(next)
  try {
    localStorage.setItem(LOOK_NAME, JSON.stringify(next))
  } catch {
    /* a private window: it holds until the page closes */
  }
  look.change(next)
}

/** Before the first drawing, for an app that has no page of its own to do it in. */
export const wearSaved = () => wear(lookNow())

/** Changed in another tab, or in the app's other window. */
const changedElsewhere = ({ key }: StorageEvent) => {
  if (key !== LOOK_NAME && key !== null) return
  const next = saved()
  wear(next)
  look.change(next)
}
if (typeof window !== 'undefined') window.addEventListener('storage', changedElsewhere)
