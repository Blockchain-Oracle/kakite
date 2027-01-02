// Your key, in whatever app you are. And the small offer in an app Kakite knows something for: a press takes that one first.
import type { Offered } from '@kakite/core/now/offered'
import type { Where } from '../contract.ts'
import { kept } from './kept.ts'
import { type KeyName } from './key.ts'
import { under } from './held.ts'
import { signedAt, stopLooking, wipe } from './look.ts'
import { focusNow, whereTheyAre } from './mac.ts'
import { audience, its, locked } from './now.ts'
import { comeDown, tellOver } from './over.ts'
import { mayRead } from './placing.ts'
import { isHere, takeOver } from './pressing.ts'
import { newOffers } from './signals/front.ts'
import { tell } from './tell.ts'
import { kakiteWindow } from './window.ts'

/** The app in front is looked at first: once Kakite is there, it's too late. */
export async function start(what: 'start' | 'again', fromLine?: boolean) {
  // With the camera open there's nothing to accept: they just sign.
  if (what === 'start' && its.now !== 'signing' && offers.takesKey()) {
    if (fromLine !== true) await offers.accept()
    return
  }
  const knows = offers.signs(),
    isAsked = offers.makesRoom()
  if ((fromLine && audience().quiet) || locked() || (fromLine !== undefined && (its.isCalling || its.isStanding)))
    return
  if (what === 'start' && its.now === 'signing') {
    if (!fromLine) tellOver('done', null)
    return
  }
  const mine = ++its.asks
  isHere()
  stopLooking()
  // In our own window, its own shape does it.
  if (fromLine === undefined && kakiteWindow()?.isFocused()) return tell(kakiteWindow(), 'sign', null)
  if (its.windowCamera && kakiteWindow()) {
    if (!fromLine) tell(kakiteWindow(), 'sign', null)
    return
  }
  const where = await here(what === 'again'),
    top = await comeDown(where.selected?.frame)
  if ((fromLine && audience().quiet) || mine !== its.asks || locked() || (its.windowCamera && kakiteWindow())) return
  if (fromLine) tellOver('start', { ...where, top, peek: true })
  else if (what === 'again') tellOver('again', { ...where, top })
  else tellOver('start', { ...where, top, ...(knows && { knows }), ...(isAsked && { isAsked }) })
}

/** In Kakite's own window there's no other app to look at. The camera is the same one, at the notch. */
export async function startInKakite() {
  if (locked() || its.now === 'signing') return
  offers.clear()
  const mine = ++its.asks
  isHere()
  stopLooking()
  const top = await comeDown()
  if (mine !== its.asks || locked()) return
  tellOver('start', { cursor: 'nowhere', app: 'Kakite', top, inKakite: true })
}

export async function here(pin = false): Promise<Where> {
  const request = ++its.lookup
  its.lastTarget = undefined
  const { cursor, name = '', selected, target, app: pid } = await whereTheyAre(mayRead(), pin)
  if (its.lookup === request) its.lastTarget = target
  its.lastApp = pid
  signedAt(its.isOnKakite)
  return { cursor, app: name, ...(target && { target }), ...(selected && { selected }) }
}

export function pressed(name: KeyName, isDown: boolean) {
  if (!isDown) return
  if (name === 'stop') {
    ++its.asks
    takeOver()
    void wipe()
    return tellOver('stop', null)
  }
  if (name === 'again') return void start('again')
  void start('start')
}
export const offers = newOffers({
  free: () => !locked() && !audience().quiet,
  isAway: () => its.now === 'away',
  tell: (offer) => tellOver('offer', offer),
  under,
  async begin(offered, pid, valid) {
    const mine = ++its.asks
    if (offered.kind === 'typing') return goesOn(offered, mine, valid)
    if (offered.kind !== 'app') return false
    const top = await comeDown()
    const focus = await focusNow(kept().types)
    if (focus.app !== pid || focus.cursor === 'password' || focus.cursor === 'unknown' || mine !== its.asks || !valid())
      return false
    ++its.lookup
    its.lastTarget = undefined
    its.lastApp = focus.app
    // A suggestion accepts signing only. No selection read, screen query,
    // automatic reply draft or command is implied by that press.
    tellOver('start', { app: offered.app, cursor: focus.cursor, top, offered })
    return true
  },
})
/** In the middle of what they write: what they sign lands right behind it, as with their key. */
async function goesOn(offered: Offered, mine: number, valid: () => boolean) {
  isHere()
  const where = await here()
  if (where.cursor !== 'box' || mine !== its.asks || !valid()) return false
  const top = await comeDown()
  if (mine !== its.asks || !valid()) return false
  tellOver('start', { ...where, top, offered })
  return true
}
