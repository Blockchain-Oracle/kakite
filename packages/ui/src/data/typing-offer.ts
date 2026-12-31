// The browser can only offer on its own Home sheet. Only counters and the
// device preference survive the draft. Never keep its text or keystrokes here.
import { enabled, LIMIT } from '@kakite/core/offers'
import { historyHere, noteOffer, present } from './offer-history.ts'

const typing = { kind: 'typing' } as const
export const TYPING = { words: 40, pauseMs: LIMIT.settleMs, hintMs: LIMIT.hintMs }
export function freshTyping() {
  let typed = 0,
    seen = false
  return {
    add(delta: number) {
      typed = Math.max(0, typed + delta)
      return typed
    },
    mark() {
      seen = true
    },
    get seen() {
      return seen
    },
  }
}

export const offersTyping = () => enabled(historyHere(), 'typing')
export const allowTypingOffers = (on: boolean) => noteOffer(typing, on ? 'resume' : 'never')
export const showTypingOffer = () => Boolean(present([typing]))
export const usedTypingOffer = () => noteOffer(typing, 'used')
