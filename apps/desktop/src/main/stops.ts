// What ends by itself: the Mac is locked, a password box, another app, somebody who watches along.
import { acceptPlay } from './acts/listens.ts'
import { tellFacts } from './facts.ts'
import { kept } from './kept.ts'
import { holdEscape } from './key.ts'
import { isDrawn } from './look.ts'
import { focusNow, forgetSelected, releaseTargets } from './mac.ts'
import { audience, its, locked } from './now.ts'
import { tellOver } from './over.ts'
import { nothingPlaced } from './placing.ts'
import { offers } from './start.ts'
import { tell } from './tell.ts'
import { kakiteWindow } from './window.ts'

// Tab and keyboard app switches don't generate a mouse event.
const FOCUS_INTERVAL_MS = 250
let probe: ReturnType<typeof setTimeout> | undefined
export function tellAudience() {
  if (audience().quiet) {
    offers.clear()
    acceptPlay(null)
  }
  const next = audience()
  tell(kakiteWindow(), 'audience', next)
  tellOver('audience', next)
  tellFacts()
}
export const power = () => {
  const paused = locked()
  if (paused) secure()
  tell(kakiteWindow(), 'power', paused)
  tellOver('power', paused)
  tellFacts()
}
export function secure() {
  offers.clear()
  acceptPlay(null)
  ++its.asks
  ++its.lookup
  ++its.revoked
  its.lastTarget = undefined
  nothingPlaced('unseen')
  watch(false)
  void releaseTargets()
  tellOver('secure', null)
}
export function watch(on: boolean) {
  clearTimeout(probe)
  const mine = ++its.watching
  if (!on) return
  const poll = async () => {
    const focus = await focusNow(kept().types).catch(() => undefined)
    if (mine !== its.watching) return
    if (!focus || focus.cursor === 'password') return secure()
    if (focus.app !== its.lastApp) {
      its.lastApp = focus.app
      tellOver('fold', null)
    }
    probe = setTimeout(() => void poll(), FOCUS_INTERVAL_MS)
  }
  void poll()
}
/** A drawing can stay when Kakite has gone up again, and somebody can still be signing. As long as they're there, Escape takes them away, and what's under a drawing is remembered. */
export function settle() {
  holdEscape(its.needsEscape || its.hasQuestion || isDrawn() || its.holdsForSigner)
  if (its.now === 'away' && !isDrawn()) void forgetSelected()
}
export const gone = (why: 'moved' | null = null) => {
  tellOver('wiped', why)
  settle()
}
