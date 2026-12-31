// How Kakite looks on this device. It stays on the device, because a phone in bed and a computer at work aren't the same.
import { useSyncExternalStore } from 'react'
import { LOOK_NAME, USUAL_LOOK, type Look } from './look-before.ts'

let now: Look | undefined
const hearing = new Set<() => void>()

function saved(): Look {
  try {
    return { ...USUAL_LOOK, ...JSON.parse(localStorage.getItem(LOOK_NAME) ?? '{}') }
  } catch {
    return USUAL_LOOK
  }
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
  now = { ...(now ?? saved()), ...change }
  wear(now)
  try {
    localStorage.setItem(LOOK_NAME, JSON.stringify(now))
  } catch {
    /* a private window: it holds until the page closes */
  }
  hearing.forEach((tell) => tell())
}

/** Before the first drawing, for an app that has no page of its own to do it in. */
export const wearSaved = () => wear((now ??= saved()))

/** Changed in another tab, or in the app's other window. */
const changedElsewhere = ({ key }: StorageEvent) => {
  if (key === LOOK_NAME || key === null) {
    wear((now = saved()))
    hearing.forEach((tell) => tell())
  }
}
if (typeof window !== 'undefined') window.addEventListener('storage', changedElsewhere)

const hear = (tell: () => void) => {
  hearing.add(tell)
  return () => {
    hearing.delete(tell)
  }
}
export const useLook = () =>
  useSyncExternalStore(
    hear,
    () => (now ??= saved()),
    () => USUAL_LOOK,
  )
