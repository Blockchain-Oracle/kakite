// The last seconds of what was heard, so one sentence can be heard again. It stays on this device, and what's older goes by itself.
import { RATE } from './heights.ts'
import { SECOND } from './numbers.ts'

type Piece = { from: number; to: number; sound: Float32Array; /** How loud it was. */ loud: number }
const loudOf = (sound: Float32Array) => Math.sqrt(sound.reduce((sum, one) => sum + one * one, 0) / (sound.length || 1))

export type Lately = ReturnType<typeof newLately>
export function newLately() {
  let all: Piece[] = []
  const inside = (from: number, to: number) => all.filter((one) => one.to > from && one.from < to)
  return {
    take(sound: Float32Array, now = performance.now()) {
      const long = (sound.length / RATE) * 1_000,
        last = all.at(-1)?.to ?? -Infinity,
        // It comes in bursts when the page is busy. Said one after the other, it was still heard one after the other.
        to = Math.abs(now - last - long) < SECOND.burstMs ? last + long : now
      all.push({ from: to - long, to, sound: Float32Array.from(sound), loud: loudOf(sound) })
      while (all[0] && all[0].to < to - SECOND.keepsMs) all.shift()
    },
    between(from: number, to: number) {
      const its = inside(from, to),
        whole = new Float32Array(its.reduce((sum, { sound }) => sum + sound.length, 0))
      let at = 0
      for (const { sound } of its) {
        whole.set(sound, at)
        at += sound.length
      }
      return whole
    },
    /** Where it's the quietest in there, so no word is cut through. */
    quietest: (from: number, to: number) =>
      inside(from, to).reduce<Piece | undefined>(
        (least, one) => (least && least.loud < one.loud ? least : one),
        undefined,
      )?.to ?? to,
    /** Where somebody who talks at this moment began: behind the last stretch that was quiet beside them. */
    beganBefore(at: number) {
      const before = inside(-Infinity, at),
        voice = Math.max(0, ...inside(at - SECOND.voiceMs, at).map(({ loud }) => loud))
      let quietMs = 0
      for (const one of before.toReversed()) {
        quietMs = one.loud < voice * SECOND.quiet ? quietMs + one.to - one.from : 0
        if (quietMs >= SECOND.pauseMs) return one.from + quietMs - SECOND.beforeMs
      }
      return before[0]?.from ?? at
    },
    close() {
      all = []
    },
  }
}
