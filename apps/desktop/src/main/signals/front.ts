// Which app they've just opened, when it's one Kakite knows something for. Whether anything may be offered there is decided in core/now/first.ts.
import { browsers, bundles, isExample, LIMIT, sites, type Example } from '@kakite/core/now/offers'
import type { MacOffer } from '../../contract.ts'
import { kept } from '../kept.ts'
import { keyNow } from '../key.ts'
import { offerPlace, watchFront } from '../mac.ts'
import { never } from '../never.ts'

const check = (idle: number) => offerPlace({ never: never(), apps: bundles, browsers, sites, idle })
type Place = { app: Example; pid: number }
type Effects = {
  free: () => boolean
  tell: (offer: MacOffer | null) => void
  begin: (place: Place, valid: () => boolean) => Promise<boolean>
}

// No history of visited websites. One pending introduction becomes invalid
// on ANY new focus, tab, lock, visibility or sharing change, even in one PID.
export function appOffers({ free, tell, begin }: Effects) {
  let enabled = false,
    version = 0,
    shown = false,
    taking = false
  let place: Place | undefined, timer: ReturnType<typeof setTimeout> | undefined
  /** As long as it's in front, also when the offer has gone. */
  let front: Example | undefined
  let watching = Promise.resolve()
  const allowed = () => enabled && kept().types && free()
  function clear() {
    ++version
    clearTimeout(timer)
    if (place) tell(null)
    place = undefined
    shown = false
    taking = false
  }
  function refresh() {
    front = undefined
    clear()
    // Rapid toggling must not leave an earlier 'on' after a later 'off'.
    watching = watching
      .then(async () => {
        await watchFront(enabled && kept().types ? [...Object.keys(bundles), ...browsers] : [])
      })
      .catch(() => {
        enabled = false
        clear()
      })
    return watching
  }
  async function settled(id: number) {
    if (id !== version || !allowed()) return
    const here = await check(LIMIT.settleMs / 1000)
    if (!here || !isExample(here.app) || !Number.isInteger(here.pid) || here.pid <= 0) return
    const keys = (await keyNow()).says
    if (id !== version || !allowed()) return
    place = { app: here.app, pid: here.pid }
    front = here.app
    tell({ id, could: [{ kind: 'app', app: here.app }], keys })
    timer = setTimeout(clear, LIMIT.hintMs + LIMIT.declineMs)
  }
  async function accept(id = version) {
    if (!shown || !place || taking || id !== version || !allowed()) return false
    const was = place
    taking = true
    const valid = () => id === version && shown && allowed()
    try {
      const here = await check(0)
      if (!valid() || here?.pid !== was.pid || here.app !== was.app) return false
      return await begin(was, valid)
    } catch {
      return false
    } finally {
      if (version === id) clear()
    }
  }
  return {
    accept,
    clear,
    refresh,
    enable(on: boolean) {
      enabled = on === true
      return refresh()
    },
    visible: () => shown,
    /** The app or the website in front, if it's one Kakite would say something about. */
    here: () => front,
    show(id: number, visible: boolean) {
      if (id !== version || !place) return
      shown = visible && allowed()
    },
    changed() {
      front = undefined
      clear()
      if (!allowed()) return
      const id = version
      timer = setTimeout(
        () =>
          void settled(id).catch(() => {
            if (id === version) clear()
          }),
        LIMIT.settleMs,
      )
    },
  }
}
