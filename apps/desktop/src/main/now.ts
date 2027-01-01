// What goes on here, as far as the main program knows. One place, so nothing has to be handed round.
import { callNow } from './signals/sounds.ts'

/** What goes on here, as far as the main program knows. */
export const its: {
  now: 'away' | 'there' | 'signing'
  /** An open window, one that's busy, one that has its own camera on. */ isWindowBusy: boolean
  windowCamera: boolean
  /** What stands at the notch or beside something. */ isBeside: boolean
  isStanding: boolean
  isCalling: boolean
  holdsForSigner: boolean
  hasQuestion: boolean
  needsEscape: boolean
  needsBox: boolean
  isOnKakite: boolean
  /** Every press is another question, maybe in another app. What was asked before it may not look there. */ asks: number
  lookup: number
  clickId: number
  watching: number
  revoked: number
  lastTarget: string | undefined
  lastApp: number | undefined
  screenLocked: boolean
  asleep: boolean
  /** A meeting can keep presenting after the microphone goes quiet. Only the person presenting can lift their menu choice. */ sharingChosen: boolean
  mirrored: boolean | undefined
  /** Calls on their own silence private offers. */ twoWayAudio: boolean
  /** Who listens to the microphone: a talk, or the shape for their name. */ pageIs: 'talk' | 'home'
} = {
  now: 'away',
  isWindowBusy: false,
  windowCamera: false,
  isBeside: false,
  isStanding: false,
  isCalling: false,
  holdsForSigner: false,
  hasQuestion: false,
  needsEscape: false,
  needsBox: false,
  isOnKakite: false,
  asks: 0,
  lookup: 0,
  clickId: 0,
  watching: 0,
  revoked: 0,
  lastTarget: undefined,
  lastApp: undefined,
  screenLocked: false,
  asleep: false,
  sharingChosen: false,
  mirrored: undefined,
  twoWayAudio: false,
  pageIs: 'talk',
}
/** Asked anew each time: while something was waited for, it may have changed. */
export const isNow = (what: (typeof its)['now']) => its.now === what
export const isSeen = () => its.now !== 'away' || its.isBeside || its.isStanding || its.isCalling

export const locked = () => its.screenLocked || its.asleep
export function audience() {
  const sharing = its.sharingChosen || its.mirrored !== false
  return { sharing, quiet: sharing || its.twoWayAudio || callNow() !== null }
}
