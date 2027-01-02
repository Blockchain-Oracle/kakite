// Where whoever signs to you stands: on the lower edge, right beside the words it's about, and never on them. On a page of ours they stand on the paper's upper edge, and the paper makes room.
import type { Box } from '../asking/seeing.ts'

/** Their picture, cut out: so much wider than it's high. */
const WIDE = 784 / 640,
  /** As a part of the screen's height. */ HIGH = { usual: 0.36, big: 0.5 },
  ON_PAPER = { usual: 0.36, big: 0.46 },
  /** On a phone the places and their own small picture stand at the lower edge, and the paper needs room over those. */
  ON_A_PHONE = { usual: 0.28, big: 0.36 },
  PHONE_WIDE = 720,
  LEAST_WIDE = 320,
  /** With no room beside the words they're smaller, before they'd ever stand on them. */ LEAST_BESIDE = 250,
  LEAST_ON_PAPER = 170,
  /** To the words, to the screen's edge, and where they stand when it's about nothing on the screen. */
  GAP = 14,
  EDGE = 10,
  FREE_EDGE = 40,
  /** Dragged, they can go this near to the edge. */ LEAST_EDGE = 6,
  /** At the sides of their picture there's usually nothing. */ AIR = 0.1
/** What's signed stands under them when it stands nowhere else. */
export const WORDS_HIGH = 86

export type Stood = { left: number; width: number }
export function standsAt({
  room: [W, H],
  words,
  isBig,
  hasWords,
  put,
  side = 'right',
}: {
  /** All of the screen, or of the page. */ room: readonly [width: number, height: number]
  /** Round all the words it's about. Nothing when nobody knows where they are. */ words?: Box | undefined
  isBig: boolean
  /** Theirs stand under them. */ hasWords: boolean
  /** Where they were dragged to. */ put?: number | undefined
  /** Where they'd rather have them, when both sides are free. */ side?: 'left' | 'right' | undefined
}): Stood {
  const width = Math.min(Math.max(LEAST_WIDE, H * HIGH[isBig ? 'big' : 'usual'] * WIDE), W - 2 * LEAST_EDGE),
    top = H - width / WIDE - (hasWords ? WORDS_HIGH : 0),
    free = (left: number) =>
      left >= LEAST_EDGE &&
      left + width <= W - LEAST_EDGE &&
      (!words ||
        left + width * AIR >= words[0] + words[2] ||
        left + width * (1 - AIR) <= words[0] ||
        words[1] + words[3] < top),
    alone = side === 'left' ? FREE_EDGE : W - width - FREE_EDGE
  const places = words
      ? [Math.min(words[0] + words[2] + GAP, W - width - EDGE), words[0] - width - GAP, EDGE]
      : [Math.max(LEAST_EDGE, alone)],
    left = [put, ...(words && side === 'left' ? [places[1], places[0], places[2]] : places)].find(
      (one) => one !== undefined && free(one),
    )
  if (left !== undefined) return { left, width }
  if (!words) return { left: Math.max(0, (W - width) / 2), width }
  const beside = Math.max(LEAST_BESIDE, W - words[0] - words[2] - GAP)
  return { left: W - beside - EDGE / 2, width: beside }
}

/** On the paper's upper edge. So high the paper has to leave free over it. */
export const highOnPaper = ([W, H]: readonly [width: number, height: number], isBig: boolean) =>
  Math.round(Math.max(LEAST_ON_PAPER, H * (W < PHONE_WIDE ? ON_A_PHONE : ON_PAPER)[isBig ? 'big' : 'usual']))
export const wideFor = (high: number) => Math.round(high * WIDE)
