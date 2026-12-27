// What the hands tell us: when someone has finished, and when they can't be seen.
import { HANDS_DOWN, HANDS_VANISHED, HELP_AFTER_MS, NOBODY_THERE_MS } from '../constants/signing'

/** 0 to 1 across the picture, from the top left as the camera sees it. */
export type Point = { x: number; y: number }
/** One look at the picture: 21 points for each hand found. */
export type Sight = { hands: Point[][]; dark: boolean }
export type Help = 'no-hands' | 'dark'
export type Verdict = { finished: boolean; help?: Help }

const WRIST = 0
const MIDDLE_TIP = 12

const height = (hand: Point[]) => Math.min(hand[WRIST]?.y ?? 1, hand[MIDDLE_TIP]?.y ?? 1)
const NOTHING: Verdict = { finished: false }

/** Ask it after every look. It says "finished" only once hands have been up and then stayed down. */
export function watchHands(startedAt: number) {
  let lastUp: { at: number; height: number } | undefined

  return ({ hands, dark }: Sight, now: number): Verdict => {
    const highest = Math.min(1, ...hands.map(height))
    if (highest < HANDS_DOWN.below) {
      lastUp = { at: now, height: highest }
      return NOTHING
    }
    if (!lastUp) {
      if (now - startedAt < HELP_AFTER_MS) return NOTHING
      return { finished: now - startedAt >= NOBODY_THERE_MS, help: dark ? 'dark' : 'no-hands' }
    }
    const away = now - lastUp.at
    if (hands.length > 0 || lastUp.height > HANDS_VANISHED.above) return { finished: away >= HANDS_DOWN.forMs }
    return { finished: away >= HANDS_VANISHED.forMs, help: away >= HANDS_DOWN.forMs ? 'no-hands' : undefined }
  }
}
