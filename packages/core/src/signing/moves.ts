// How much the signer's hands move right now, so Kakite's line moves with them. Two tiny pictures are held against each other, a few times a second, and only while somebody looks at the line.
const WIDE = 24,
  HIGH = 20,
  /** Not more often than this. */ EVERY_MS = 90,
  /** Nobody asked for this long, so nobody is looking. */ WANTED_MS = 500,
  /** How different two such pictures are, on average and out of 255, when hands move a lot. Somebody who only stands there is at 0.5. */
  A_LOT = 5,
  STILL = 0.6

export function newMoves() {
  let before: Uint8ClampedArray | undefined,
    lookedAt = 0,
    wantedAt = -Infinity,
    level = 0,
    context: OffscreenCanvasRenderingContext2D | null | undefined
  return {
    /** From 0 to 1. */
    get now() {
      wantedAt = performance.now()
      return level
    },
    rest() {
      level = 0
      before = undefined
    },
    /** The upper half is them, the lower one only says where they end. */
    look(picture: VideoFrame) {
      const at = performance.now()
      if (at - wantedAt > WANTED_MS || at - lookedAt < EVERY_MS) return
      context ??= new OffscreenCanvas(WIDE, HIGH).getContext('2d', { willReadFrequently: true })
      if (!context) return
      lookedAt = at
      context.drawImage(picture, 0, 0, picture.displayWidth, picture.displayHeight / 2, 0, 0, WIDE, HIGH)
      const now = context.getImageData(0, 0, WIDE, HIGH).data
      if (before) level = between(before, now)
      before = now
    },
  }
}

/** Only one of the colours: it's enough to see that something moved. */
export function between(one: Uint8ClampedArray, other: Uint8ClampedArray) {
  let all = 0
  for (let i = 1; i < one.length; i += 4) all += Math.abs(one[i]! - other[i]!)
  return Math.min(1, Math.max(0, (all / (one.length / 4) - STILL) / (A_LOT - STILL)))
}
