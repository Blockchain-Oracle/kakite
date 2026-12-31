// The browser can only offer on its own Home sheet. Only counters and the
// device preference survive the draft. Never keep its text or keystrokes here.
import { LIMIT } from '@kakite/core/offers'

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
