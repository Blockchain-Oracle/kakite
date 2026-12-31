// How hard somebody pushes their voice. Not by how loud it comes in, because microphones even that out: a raised voice is higher, and more of it is in the high part.
// It says nothing by itself, only against how the same person usually talks. Measured on 400 sentences by 40 people: context/plan/23-more-than-one-person.md.
import { RATE } from './heights.ts'
import { EFFORT } from './numbers.ts'

/** `high`: the high part against the low part, in decibels. `pitch`: in half tones. */
export type Effort = { high: number; pitch: number }
/** From when to when it was measured, on the page's own clock. */
export type HeardEffort = Effort & { from: number; at: number }
const LONG = 512,
  STEP = 320,
  LOUDEST = 0.4,
  BORDER_HZ = 1_000,
  TOP_HZ = 5_000,
  LOW_HZ = 70,
  HIGH_HZ = 500,
  IS_A_TONE = 0.6

export function effortOf(sound: Float32Array): Effort | undefined {
  const all: { at: number; power: number }[] = []
  for (let at = 0; at + LONG <= sound.length; at += STEP) {
    let power = 0
    for (let i = 0; i < LONG; i += 1) power += sound[at + i]! ** 2
    all.push({ at, power })
  }
  const loudest = all.toSorted((a, b) => b.power - a.power).slice(0, Math.ceil(all.length * LOUDEST)),
    tones: number[] = []
  let low = 0,
    high = 0
  for (const { at, power } of loudest) {
    if (power <= 0) continue
    // How alike it is to itself a moment later: the first lag that's as good as any is one swing of the voice.
    let best = 0,
      lag = 0
    for (let by = Math.floor(RATE / HIGH_HZ); by <= RATE / LOW_HZ; by += 1) {
      let both = 0,
        a = 0,
        b = 0
      for (let i = 0; i + by < LONG; i += 1) {
        const x = sound[at + i]!,
          y = sound[at + i + by]!
        both += x * y
        a += x * x
        b += y * y
      }
      const is = both / Math.sqrt(a * b + 1e-12)
      if (is > best + 0.02) {
        best = is
        lag = by
      }
    }
    if (best > IS_A_TONE) tones.push(RATE / lag)
    for (let i = 2; (i * RATE) / LONG < TOP_HZ; i += 1) {
      let re = 0,
        im = 0
      // Every third height is enough to know how much is where.
      if (i % 3) continue
      const turn = 2 * Math.cos((2 * Math.PI * i) / LONG)
      for (let n = 0; n < LONG; n += 1) {
        const now = sound[at + n]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / LONG)) + turn * re - im
        im = re
        re = now
      }
      const its = (re * re + im * im - turn * re * im) / power
      if ((i * RATE) / LONG < BORDER_HZ) low += its
      else high += its
    }
  }
  if (tones.length < EFFORT.leastTones || !low) return undefined
  const middle = tones.toSorted((a, b) => a - b)[Math.floor(tones.length / 2)]!
  return { high: 10 * Math.log10(high / low), pitch: 12 * Math.log2(middle / 100) }
}
/** What they said since they last stopped for a moment. `frames` are the moments they were heard in, `gap` how many are missing in a pause. */
export function sincePause(frames: readonly number[], gap: number): readonly number[] {
  let i = frames.length - 1
  while (i > 0 && frames[i]! - frames[i - 1]! <= gap) i -= 1
  return frames.slice(Math.max(0, i))
}
const middleOf = (all: number[]) => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)]!
/** `usual`: the same person, before this. Nothing, as long as too little is known of them. */
export function isRaised(now: readonly Effort[], usual: readonly Effort[]): boolean {
  if (!now.length || usual.length < EFFORT.knowsAfter) return false
  /** Over their middle, and further than their voice goes up and down anyway. */
  const isOver = (what: keyof Effort, least: number) => {
    const its = usual.map((one) => one[what]),
      middle = middleOf(its)
    return (
      middleOf(now.map((one) => one[what])) - middle >=
      Math.max(least, EFFORT.spreads * middleOf(its.map((one) => Math.abs(one - middle))))
    )
  }
  return isOver('high', EFFORT.higherBy) && isOver('pitch', EFFORT.tonesUp)
}
