// What they've just opened, and where they've been writing for a while: an app Kakite knows something for, a date in a message, a long letter, a form. Whether anything may be offered there is decided in core/now/first.ts.
import {
  browsers,
  bundles,
  isExample,
  isRead,
  LIMIT,
  MACHINES,
  MARKED,
  sites,
  TYPING,
  type Hint,
} from '@kakite/core/now/offers'
import { isToSign, writesIn, type Offered } from '@kakite/core/now/offered'
import { foundIn, sameAs, type Found, type Spot } from '@kakite/core/now/opened/index'
import { typedTexts, type Typed } from '@kakite/core/now/typed'
import type { MacOffer } from '../../contract.ts'
import { kept } from '../kept.ts'
import { keyNow } from '../key.ts'
import { glance, markedPlace, offerPlace, stopGlance, watchFront, watchMarking, watchTyping } from '../mac.ts'
import { never } from '../never.ts'

/** Reading what they open is a yes of its own. */
const mayRead = (kind: Hint) => !isRead(kind) || (kept().sees.unasked === true && kept().sees.when === 'always')
/** Somebody who goes from one thing to the next isn't read after at every step. */
const READS_AGAIN_MS = 4_000
const check = (idle: number, writes = false) =>
  offerPlace({
    never: never(),
    apps: bundles,
    browsers,
    sites,
    idle,
    ...(writes && { writing: { notIn: MACHINES } }),
  })
/** A window, read on this computer by our own rules. */
async function read() {
  const its = await glance({
    never: never(),
    apps: bundles,
    sites,
    browsers,
    notIn: MACHINES,
    idle: LIMIT.settleMs / 1000,
  })
  if (!its || !isRight(its.pid)) return undefined
  const { look, pid, id, app } = its,
    found = foundIn(
      {
        pieces: look.pieces,
        title: look.title,
        isCut: look.isCut,
        name: writesIn({ name: its.name }),
        id,
        ...(app && isExample(app) && { app }),
      },
      { now: Date.now(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    )
  return { pid, list: look.list, found }
}
type Place = {
  /** Whichever they haven't had enough of: that the page knows. */ could: readonly Offered[]
  pid: number
  /** The box they write in. */ box?: number
  /** What it was found in, to draw the line under it. */ read?: { list: number; found: readonly Found[] }
}
type Effects = {
  free: () => boolean
  /** Nobody signs, and nothing of Kakite's is there. */ isAway: () => boolean
  tell: (offer: MacOffer | null) => void
  /** The line under what it's about, for as long as it's asked. */ under: (
    spots?: readonly Spot[],
    list?: number,
    reads?: readonly Spot[],
  ) => void
  begin: (offered: Offered, pid: number, valid: () => boolean) => Promise<boolean>
}

const isRight = (pid: number) => Number.isInteger(pid) && pid > 0

// No history of visited websites. One pending introduction becomes invalid
// on ANY new focus, tab, lock, visibility or sharing change, even in one PID.
export function newOffers({ free, isAway, tell, under, begin }: Effects) {
  let kinds: readonly Hint[] = [],
    version = 0,
    /** What stands there. */ shown: Offered | undefined,
    taking = false,
    /** Their camera came on, and it waits under their picture for a yes. */ keeps = false,
    readAt = 0
  let place: Place | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    marking: ReturnType<typeof setTimeout> | undefined
  /** As long as it's in front, also when the offer has gone. */
  let front: Offered | undefined
  const texts = typedTexts(),
    /** Opened again, it isn't asked again. Only until Kakite is started anew, and nowhere else. */ had =
      new Set<string>()
  let lastBox: number | undefined
  let watching = Promise.resolve()
  const allowed = (kind: Hint) => kinds.includes(kind) && kept().types && mayRead(kind) && free()
  const reads = () => allowed('date') || allowed('letter') || allowed('form')
  function clear() {
    ++version
    clearTimeout(timer)
    void stopGlance().catch(() => {})
    if (place) tell(null)
    if (shown) under()
    place = undefined
    shown = undefined
    taking = false
    keeps = false
  }
  function refresh() {
    front = undefined
    clear()
    // Rapid toggling must not leave an earlier 'on' after a later 'off'.
    watching = watching
      .then(async () => {
        const mayLook = kept().types && kinds.length > 0
        await watchFront(
          mayLook ? [...Object.keys(bundles), ...browsers] : [],
          mayLook && kinds.some((kind) => isRead(kind) && mayRead(kind)),
        )
        await watchTyping(mayLook && kinds.includes('typing') ? TYPING.pauseMs / 1000 : null)
        await watchMarking(mayLook && kinds.includes('marked'))
      })
      .catch(() => {
        kinds = []
        clear()
      })
    return watching
  }
  async function offer(id: number, its: Place) {
    const keys = (await keyNow()).says,
      could = its.could.filter(({ kind }) => allowed(kind))
    if (id !== version || !could.length) return false
    place = its
    tell({ id, could: [...could], keys })
    timer = setTimeout(clear, LIMIT.hintMs + LIMIT.declineMs)
    return true
  }
  async function opened(id: number) {
    if (id !== version) return
    const here = allowed('app') ? await check(LIMIT.settleMs / 1000) : undefined,
      app = here?.app && isExample(here.app) && isRight(here.pid) ? { kind: 'app' as const, app: here.app } : undefined,
      seen = id === version && reads() && isAway() ? await read() : undefined
    readAt = Date.now()
    if (id !== version || (app && seen && here!.pid !== seen.pid)) return
    const found = seen?.found.filter((one) => !had.has(sameAs(one))) ?? [],
      could = [...found.map(({ offered }) => offered), ...(app ? [app] : [])]
    if (!could.length) return
    const its = { could, pid: (seen ?? here)!.pid, ...(seen && found.length && { read: { list: seen.list, found } }) }
    if ((await offer(id, its)) && app) front = app
  }
  async function wrote(id: number, box: number) {
    const here = await check(0, true)
    if (here && isRight(here.pid) && id === version && isAway())
      await offer(id, { could: [{ kind: 'typing', where: writesIn(here) }], pid: here.pid, box })
  }
  async function marks(id: number) {
    const pid = await markedPlace({
      never: never(),
      notIn: MACHINES,
      least: MARKED.letters,
      idle: MARKED.afterMs / 1000 - 0.05,
    })
    if (pid === null || !isRight(pid) || id !== version || place || !isAway()) return
    clear()
    await offer(version, { could: [{ kind: 'marked' }], pid })
  }
  const unless = (id: number, looks: Promise<unknown>) =>
    void looks.catch(() => {
      if (id === version) clear()
    })
  /** Their key, or "Sign" beside it. What's answered with yes the page does by itself. */
  async function accept(id = version) {
    if (!shown || !place || taking || id !== version || !allowed(shown.kind)) return false
    const { pid } = place,
      offered = shown
    taking = true
    const valid = () => id === version && shown === offered && allowed(offered.kind)
    try {
      const here = await check(0, offered.kind === 'typing')
      if (!valid() || here?.pid !== pid) return false
      if (offered.kind === 'app' && here.app !== offered.app) return false
      if (offered.kind === 'typing' && writesIn(here) !== offered.where) return false
      return await begin(offered, pid, valid)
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
    /** There's something to sign, and their key begins just that. */
    takesKey: () => shown !== undefined && isToSign(shown.kind),
    /** They've pressed their key by themselves. Says which app that was in, if it's one Kakite would say something about. */
    signs() {
      if (lastBox !== undefined) texts.mark(lastBox)
      return front?.kind === 'app' ? front.app : undefined
    },
    /** Kakite is there now, so what was offered goes. A question with yes and no waits under their picture: nobody has answered it by pressing the key. */
    makesRoom() {
      if (shown && isRead(shown.kind)) keeps = true
      if (keeps) clearTimeout(timer)
      else clear()
      return keeps
    },
    show(id: number, kind: Hint, isVisible: boolean) {
      if (id !== version || !place) return
      const before = shown,
        next = isVisible && allowed(kind) ? place.could.find((one) => one.kind === kind) : undefined
      shown = next
      // Once in a text, whatever they do in it afterwards.
      if (shown && place.box !== undefined) texts.mark(place.box)
      const found = place.read?.found.find(({ offered }) => offered === next)
      if (found) {
        had.add(sameAs(found))
        under(found.spots, place.read!.list, found.reads)
      } else if (before) under()
    },
    changed() {
      front = undefined
      clear()
      if (!allowed('app') && !reads()) return
      const id = version,
        rests = reads() ? readAt + READS_AGAIN_MS - Date.now() : 0
      timer = setTimeout(() => unless(id, opened(id)), Math.max(LIMIT.settleMs, rests))
    },
    /** What's asked there already goes before a tip. */
    marked() {
      clearTimeout(marking)
      if (!allowed('marked') || !isAway() || place) return
      // Until something is found, whatever they've opened is still read in its own time.
      const id = version
      marking = setTimeout(() => unless(id, marks(id)), MARKED.afterMs)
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
