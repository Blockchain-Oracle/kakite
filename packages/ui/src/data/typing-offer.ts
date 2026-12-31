// The browser can only offer on its own Home sheet. Only counters and the
// device preference survive the draft. Never keep its text or keystrokes here.
import { suggestionsAllowed } from './local.ts'

const KEY = 'kakite-typing-offer'
const LIMIT = { perDay: 3, ignored: 3, learned: 5 }
export const TYPING = { words: 40, pauseMs: 1500, hintMs: 8000 }
export function freshTyping() {
  let typed = 0, seen = false
  return {
    add(delta: number) { typed = Math.max(0, typed + delta); return typed },
    mark() { seen = true },
    get seen() { return seen },
  }
}
type Counts = { day: string; shown: number; ignored: number; used: number; off: boolean }
let memory: Counts | undefined

function current(): Counts {
  const day = new Date().toDateString()
  let stored = memory
  try { stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? undefined } catch { /* keep it for this visit */ }
  const now = { day, shown: 0, ignored: 0, used: 0, off: false, ...stored }
  if (now.day !== day) return { ...now, day, shown: 0 }
  return now
}
function save(counts: Counts) {
  memory = counts
  try { localStorage.setItem(KEY, JSON.stringify(counts)) } catch { /* this visit only */ }
}

const allowed = (counts: Counts) => !counts.off && counts.ignored < LIMIT.ignored && counts.used < LIMIT.learned
export const offersTyping = () => allowed(current())
export function allowTypingOffers(allow: boolean) {
  const counts = current()
  if (allow) { counts.ignored = 0; counts.used = 0 }
  save({ ...counts, off: !allow })
}
export function showTypingOffer() {
  const counts = current()
  if (!suggestionsAllowed() || !allowed(counts) || counts.shown >= LIMIT.perDay) return false
  save({ ...counts, shown: counts.shown + 1, ignored: counts.ignored + 1 })
  return true
}
export function usedTypingOffer() {
  const counts = current()
  save({ ...counts, ignored: 0, used: counts.used + 1 })
}
