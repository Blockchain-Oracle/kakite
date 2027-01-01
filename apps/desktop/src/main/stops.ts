// What ends by itself: the Mac is locked, a password box, another app, somebody who watches along.
import { setTimeout as wait } from 'node:timers/promises'
import type { Told } from '../contract.ts'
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
const FOCUS_INTERVAL_MS = 250,
  /** Nobody types a password and a code for longer. Some apps say for days that somebody does. */ TYPES_IT_WITHIN_MS =
    2 * 60_000,
  /** Between two windows nobody has the cursor for a moment, and that isn't a password either. */ LEFT_AFTER = 2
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
export function secure(why: Told['secure'] = null) {
  offers.clear()
  acceptPlay(null)
  ++its.asks
  ++its.lookup
  ++its.revoked
  its.lastTarget = undefined
  nothingPlaced('unseen')
  watch(false)
  void releaseTargets()
  tellOver('secure', why)
}
/** Their camera went off because of a password. Once they're somewhere else it can be there again, unless they pressed something meanwhile. */
export async function passwordLeft(): Promise<boolean> {
  const mine = its.asks,
    until = Date.now() + TYPES_IT_WITHIN_MS
  let elsewhere = 0
  while (Date.now() < until && elsewhere < LEFT_AFTER) {
    await wait(FOCUS_INTERVAL_MS)
    const focus = await focusNow(kept().types).catch(() => undefined)
    if (mine !== its.asks || locked()) return false
    elsewhere = focus && focus.cursor !== 'password' ? elsewhere + 1 : 0
  }
  return elsewhere >= LEFT_AFTER
}
export function watch(on: boolean) {
  clearTimeout(probe)
  const mine = ++its.watching
  if (!on) return
  const poll = async () => {
    const focus = await focusNow(kept().types).catch(() => undefined)
    if (mine !== its.watching) return
    if (!focus || focus.cursor === 'password') return secure(focus && 'password')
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
