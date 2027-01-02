// What they've just opened, when it's an app Kakite knows something for, and where they've been writing for a while. Whether anything may be offered there is decided in core/now/first.ts.
import { browsers, bundles, isExample, LIMIT, MACHINES, sites, TYPING, type Hint } from '@kakite/core/now/offers'
import { writesIn, type Offered } from '@kakite/core/now/offered'
import { typedTexts, type Typed } from '@kakite/core/now/typed'
import type { MacOffer } from '../../contract.ts'
import { kept } from '../kept.ts'
import { keyNow } from '../key.ts'
import { offerPlace, watchFront, watchTyping } from '../mac.ts'
import { never } from '../never.ts'

const check = (idle: number, writes = false) =>
  offerPlace({
    never: never(),
    apps: bundles,
    browsers,
    sites,
    idle,
    ...(writes && { writing: { notIn: MACHINES } }),
  })
export type Place = { offered: Offered; pid: number; /** The box they write in. */ box?: number }
type Effects = {
  free: () => boolean
  /** Nobody signs, and nothing of Kakite's is there. */ isAway: () => boolean
  tell: (offer: MacOffer | null) => void
  begin: (place: Place, valid: () => boolean) => Promise<boolean>
}

const isRight = (pid: number) => Number.isInteger(pid) && pid > 0

// No history of visited websites. One pending introduction becomes invalid
// on ANY new focus, tab, lock, visibility or sharing change, even in one PID.
export function newOffers({ free, isAway, tell, begin }: Effects) {
  let kinds: readonly Hint[] = [],
    version = 0,
    shown = false,
    taking = false
  let place: Place | undefined, timer: ReturnType<typeof setTimeout> | undefined
  /** As long as it's in front, also when the offer has gone. */
  let front: Offered | undefined
  const texts = typedTexts()
  let lastBox: number | undefined
  let watching = Promise.resolve()
  const allowed = (kind: Hint) => kinds.includes(kind) && kept().types && free()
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
        const mayLook = kept().types && kinds.length > 0
        await watchFront(mayLook ? [...Object.keys(bundles), ...browsers] : [])
        await watchTyping(mayLook && kinds.includes('typing') ? TYPING.pauseMs / 1000 : null)
      })
      .catch(() => {
        kinds = []
        clear()
      })
    return watching
  }
  async function offer(id: number, its: Place) {
    const keys = (await keyNow()).says
    if (id !== version || !allowed(its.offered.kind)) return false
    place = its
    tell({ id, could: [its.offered], keys })
    timer = setTimeout(clear, LIMIT.hintMs + LIMIT.declineMs)
    return true
  }
  async function opened(id: number) {
    if (id !== version || !allowed('app')) return
    const here = await check(LIMIT.settleMs / 1000)
    if (!here?.app || !isExample(here.app) || !isRight(here.pid)) return
    const offered = { kind: 'app' as const, app: here.app }
    if (await offer(id, { offered, pid: here.pid })) front = offered
  }
  async function wrote(id: number, box: number) {
    const here = await check(0, true)
    if (here && isRight(here.pid) && id === version && isAway())
      await offer(id, { offered: { kind: 'typing', where: writesIn(here) }, pid: here.pid, box })
  }
  const unless = (id: number, looks: Promise<unknown>) =>
    void looks.catch(() => {
      if (id === version) clear()
    })
  async function accept(id = version) {
    if (!shown || !place || taking || id !== version || !allowed(place.offered.kind)) return false
    const was = place,
      { offered } = was
    taking = true
    const valid = () => id === version && shown && allowed(offered.kind)
    try {
      const here = await check(0, offered.kind === 'typing')
      if (!valid() || here?.pid !== was.pid) return false
      if (offered.kind === 'app' ? here.app !== offered.app : writesIn(here) !== offered.where) return false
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
    enable(wanted: readonly Hint[]) {
      kinds = wanted
      return refresh()
    },
    visible: () => shown,
    /** They've pressed their key by themselves. Says which app that was in, if it's one Kakite would say something about. */
    signs() {
      if (lastBox !== undefined) texts.mark(lastBox)
      return front?.kind === 'app' ? front.app : undefined
    },
    show(id: number, visible: boolean) {
      if (id !== version || !place) return
      shown = visible && allowed(place.offered.kind)
      // Once in a text, whatever they do in it afterwards.
      if (shown && place.box !== undefined) texts.mark(place.box)
    },
    changed() {
      front = undefined
      clear()
      if (!allowed('app')) return
      const id = version
      timer = setTimeout(() => unless(id, opened(id)), LIMIT.settleMs)
    },
    /** The first key after a pause. They go on without it, whatever was offered or was about to be. */
    typing: clear,
    typed({ isPause, ...typed }: Typed & { isPause: boolean }) {
      lastBox = typed.box
      const fits = texts.add(typed)
      if (!fits || !isPause || !allowed('typing') || !isAway()) return
      clear()
      unless(version, wrote(version, typed.box))
    },
  }
}
