// What nobody finds by accident, said once, right after something worked. In the order people need them.
export const TIPS = ['hands', 'read', 'act', 'point'] as const
export type Tip = (typeof TIPS)[number]

/** How many they've had and when the last one was, or "no" once they've switched them off. */
export const TIPS_KEPT = 'tips'
export const NO_TIPS = 'no'
const APART_MS = 10 * 60_000

export function tipNow(kept: string, now: number): Tip | undefined {
  if (kept === NO_TIPS) return undefined
  const [had = 0, at = 0] = kept.split(' ').map(Number)
  return now - at < APART_MS ? undefined : TIPS[had]
}
export const tipHad = (tip: Tip, now: number) => `${TIPS.indexOf(tip) + 1} ${now}`
/** From the first one again. */
export const tipsAgain = ''
