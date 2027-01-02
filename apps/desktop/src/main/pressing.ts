// Uses another app for them, by its own boxes and buttons. Only while they're there, and only until they touch the mouse or the keyboard: from then on it's theirs.
import { joinedIn } from '@kakite/core/deeds/joined'
import type { Presses } from '@kakite/core/deeds/pressing'
import { isSignIn } from '@kakite/core/device/known-here'
import type { Unseen } from '@kakite/core/asking/seeing'
import { app, powerMonitor } from 'electron'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { leaves, leftToThem, yours } from './held.ts'
import { kept } from './kept.ts'
import { openedPage, sawPage } from './known-here.ts'
import { draw, lookToPress, stopLooking, wipe } from './look.ts'
import {
  beginUsing,
  emptyPiece,
  endUsing,
  enterIn,
  fillPiece,
  hearHands,
  holdReady,
  howIsIt,
  mayType,
  openThis,
  pressPiece,
  pressReady,
  showPiece,
  whereTheyAre,
  wholeOf,
  type Acted,
  type HowReady,
} from './mac.ts'
import { neverPressed } from './never.ts'
import { openInTheirs } from './their-browser.ts'

/** They touched the mouse or a key, or signed, so long ago at the most. Guess. */
const THERE_WITHIN_S = 120
/** Twice the same, this far apart, is still. A press while something still moves is often lost. */
const STILL_AFTER_MS = 250,
  STILL_WITHIN_MS = 4_000,
  LIT_MS = 350,
  COMES_WITHIN_MS = 6_000
/** The Mac's own questions, what it may let whom do, and passwords. What they allow Kakite to look at changes nothing here. */
const NEVER_PRESSED = [
  'com.apple.systempreferences',
  'com.apple.SecurityAgent',
  'com.apple.UserNotificationCenter',
  'com.apple.coreservices.uiagent',
  'com.apple.loginwindow',
  'com.apple.LocalAuthentication.UIAgent',
  'com.apple.installer',
]
const neverHere = () => neverPressed(NEVER_PRESSED)

let signedAt = 0
/** They pressed our key, signed, or said yes here. Hands in the air don't move a mouse. */
export const isHere = () => {
  signedAt = Date.now()
}
const isThere = () =>
  powerMonitor.getSystemIdleState(THERE_WITHIN_S) === 'active' ||
  (powerMonitor.getSystemIdleState(THERE_WITHIN_S) !== 'locked' && Date.now() - signedAt < THERE_WITHIN_S * 1_000)

/** What's going on. One at a time: there's only one app in front. `pid`: from its first look to its last press it's this app. `list`: what it saw last, because a piece's number means something else in the next one. */
type Run = { run: string; pid: number; app: string; saw: string; list: number }
let now: Run | undefined,
  isPressing = false
/** Whoever asks for a run that's over gets nothing. The next one isn't theirs. */
const runOf = (run: string) => (now?.run === run ? now : undefined)
const TOOK_OVER = 'You took over, so I stopped there.',
  NOT_THERE = 'Nobody is at that computer, so I didn’t touch it.',
  BUSY = 'I’m still busy in another app. Try again in a moment.'
/** They took the mouse or the keyboard, or pressed Escape. */
export function takeOver() {
  if (now) {
    now = undefined
    void hearHands(false)
    void endUsing()
    stopLooking()
    void wipe()
  }
}

const UNSEEN: Record<Unseen['unseen'], string> = {
  never: 'You told me never to look at your screen. That’s in You, under what I may see.',
  notAllowed: 'The Mac doesn’t let me press in other apps yet. Switch on “Put my words in the box” in You, and I can.',
  leftOut: 'You told me never to look there.',
  private: 'That one is yours. I never touch banks, passwords or what the Mac asks you.',
  privateWindow: 'I never look in private windows.',
  picture: 'That window doesn’t say what’s in it, so I can’t press anything there.',
  nothing: 'That window doesn’t say what’s in it, so I can’t press anything there.',
  closed: TOOK_OVER,
  ask: '',
}
const COULD_NOT: Partial<Record<Acted, string>> = {
  another: TOOK_OVER,
  password: 'I don’t write passwords.',
  full: 'Something is written in that box already, so I didn’t touch it.',
  notIn: 'The words didn’t go into the box.',
}
const WHY: Partial<Record<HowReady, string>> = {
  gone: 'That window is gone, or Kakite was closed meanwhile. Ask me once more.',
  another: 'Something else is open there now. Go back to where it was, then press it once more.',
  changed: 'What’s in the box isn’t what’s on the card any more.',
  off: 'That button is switched off there.',
  never: 'That one is yours. I never press anything there.',
}
const saysAll = (pieces: { words: string; is?: string | undefined; now?: string | undefined }[]) =>
  JSON.stringify(pieces.map(({ words, is, now: its }) => [words, is, its]))

/** What's held until they say yes, as it was put in the box. */
const held = new Map<string, string | undefined>()

export const presses: Presses = {
  async begin(what) {
    if (now || isPressing) return { cannot: BUSY }
    if (!isThere()) return { cannot: NOT_THERE }
    if (!kept().types || !(await mayType(process.pid))) return { cannot: UNSEEN.notAllowed }
    if (what) {
      const isPage = typeof what !== 'string'
      if (isPage) openedPage(what.page)
      // A page or a file isn't an app. There's another way to open those.
      const { opened, app: wanted } = isPage
        ? ((await openInTheirs(what.page)) ?? {})
        : /^[a-z]+:|^[/~]/i.test(what)
          ? {}
          : await openThis(what)
      if (!opened)
        return isPage
          ? { cannot: 'I couldn’t open that page in your browser.' }
          : { cannot: `I didn’t find “${what}” on this Mac.`, isMissing: true }
      const until = Date.now() + COMES_WITHIN_MS
      while (Date.now() < until && (await whereTheyAre(null)).app !== wanted) await wait(STILL_AFTER_MS)
      // Whatever else is in front by now isn't what they meant.
      if ((await whereTheyAre(null)).app !== wanted)
        return { cannot: `${opened} didn’t come to the front, so I touched nothing.` }
    }
    const { app: pid, name: called = '' } = await whereTheyAre(null)
    if (!pid || pid === process.pid) return { cannot: 'Kakite itself is in front. Say which app you mean.' }
    if (now || isPressing) return { cannot: BUSY }
    const mine = (now = { run: randomUUID(), pid, app: called, saw: '', list: -1 })
    await hearHands(true)
    await whereTheyAre(neverHere())
    const can = await beginUsing(neverHere())
    if (now !== mine) return { cannot: TOOK_OVER }
    return can.can
      ? { app: called, run: mine.run, ...(can.isBrowser && { isBrowser: true }) }
      : (await presses.end(mine.run, false), { cannot: UNSEEN.nothing })
  },
  async look(run, menus) {
    const mine = runOf(run),
      isOn = () => now === mine
    if (!mine) return { cannot: TOOK_OVER }
    const look = async () => {
      const { name, app: pid } = await whereTheyAre(neverHere())
      return pid === mine.pid ? lookToPress({ menus, never: neverHere() }, isOn) : { other: name || 'Another app' }
    }
    const until = Date.now() + STILL_WITHIN_MS
    let seen = await look()
    while (isOn() && !('other' in seen) && Date.now() < until) {
      await wait(STILL_AFTER_MS)
      const again = await look(),
        isSame = 'sees' in seen && 'sees' in again && saysAll(seen.sees.pieces) === saysAll(again.sees.pieces)
      seen = again
      if (isSame) break
    }
    if (!isOn()) return { cannot: TOOK_OVER }
    if ('other' in seen) return { cannot: `${seen.other} came to the front, so I stopped. I was in ${mine.app}.` }
    if ('unseen' in seen) return { cannot: UNSEEN[seen.unseen] || UNSEEN.nothing }
    const saw = saysAll(seen.sees.pieces),
      changed = saw !== mine.saw
    if (seen.site && changed)
      sawPage({ site: seen.site, title: seen.sees.title, browser: mine.app, pieces: seen.sees.pieces })
    mine.saw = saw
    mine.list = seen.list
    const isOut = seen.site && isSignIn({ site: seen.site, pieces: seen.sees.pieces })
    return { app: mine.app, sees: seen.sees, changed, ...(isOut && { isOut: true as const }) }
  },
  async whole(run, spot) {
    const mine = runOf(run)
    return (mine && (await wholeOf({ list: mine.list, ...spot }))) || undefined
  },
  async act(run, step) {
    const mine = runOf(run)
    if (!mine) return { is: 'stop', why: TOOK_OVER }
    if (step.does !== 'show') {
      await presses.light(run, [step.piece])
      await wait(LIT_MS)
    }
    if (now !== mine) return { is: 'stop', why: TOOK_OVER }
    const { list } = mine,
      { does } = step,
      at = { list, piece: step.piece }
    const did = await (step.does === 'press'
      ? pressPiece({ list, ...step })
      : step.does === 'write'
        ? fillPiece({ list, ...step })
        : step.does === 'empty'
          ? emptyPiece({ list, ...step })
          : does === 'enter'
            ? enterIn(at)
            : showPiece(at))
    if (now === mine) await wipe()
    const why = COULD_NOT[did]
    return did === 'did'
      ? { is: 'did' }
      : why
        ? { is: 'stop', why, ...(did !== 'another' && { isOnlyThis: true as const }) }
        : { is: 'missed' }
  },
  async light(run, pieces) {
    const mine = runOf(run)
    if (mine)
      await draw(
        pieces.map((piece, i) => ({ how: 'ring' as const, piece, ...(pieces.length > 1 && { says: String(i + 1) }) })),
        false,
        () => {},
        mine.list,
      )
  },
  async yours(run, pieces) {
    const mine = runOf(run)
    if (mine || !pieces.length) await yours(pieces, mine?.list ?? 0)
  },
  async left() {
    return leftToThem()
  },
  async hold(run, { piece, words, name, to, isKey, text }) {
    const mine = runOf(run),
      id = randomUUID()
    const found =
      mine &&
      (await holdReady({
        id,
        list: mine.list,
        piece,
        ...(words !== undefined && { words }),
        ...(name !== undefined && { name }),
        ...(to !== undefined && { to }),
        isKey,
        never: neverHere(),
      }))
    if (!found?.isHeld || now !== mine) return undefined
    held.set(id, text)
    return {
      id,
      stood: found.stood,
      ...(found.to && { to: found.to }),
      ...(found.row && { row: found.row }),
      ...(found.hasMore && { hasMore: true }),
    }
  },
  async end(run, isLit) {
    if (!runOf(run)) return
    now = undefined
    await hearHands(false)
    await endUsing()
    stopLooking()
    if (!isLit) await wipe()
  },
  async press(id, words) {
    if (!isThere()) return { is: 'no', why: NOT_THERE }
    // Pressing brings another app to the front, and what's going on would carry on in there.
    if (now || isPressing) return { is: 'no', why: BUSY }
    // They can have closed all of it since the card was made.
    if (!kept().types || !(await mayType(process.pid))) return { is: 'no', why: UNSEEN.notAllowed }
    if (kept().sees.when === 'never') return { is: 'no', why: UNSEEN.never }
    isPressing = true
    try {
      const { is, why } = await pressReady({ id, never: neverHere(), old: held.get(id), words })
      if (is !== 'no') {
        held.delete(id)
        await wipe()
      }
      return { is, ...(why && WHY[why] && { why: WHY[why] }) }
    } finally {
      isPressing = false
    }
  },
  async how(id) {
    if (!held.has(id)) return { is: 'else' }
    const { is, came, isInFront } = await howIsIt(id, neverHere())
    if (is === 'changed') return { is, joined: joinedIn(came), isInFront }
    return { is: is === 'ready' || is === 'there' || is === 'another' ? is : 'else', isInFront }
  },
  leaves,
  async forget(id) {
    // The ring may be somebody else's by now.
    if (held.delete(id) && !now && !isPressing) await wipe()
  },
}
app.on('will-quit', () => {
  now = undefined
})
