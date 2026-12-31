// What was signed once is played from here the next time: at once, and for nothing. The oldest go first.
import type { Strip } from './tape.ts'

export type Signed = Map<string, Strip>
const MOST_KEPT = 60
export const signedHere: Signed = new Map()
export function keepSign(kept: Signed, name: string, strip: Strip) {
  kept.set(name, strip)
  if (kept.size > MOST_KEPT) kept.delete(kept.keys().next().value!)
}
/** Somebody else may sit here next. */
export const forgetSigned = () => signedHere.clear()
