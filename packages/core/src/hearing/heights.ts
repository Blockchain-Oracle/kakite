// What the voice and sound models look at instead of sound: how strong each height is, every hundredth of a second.
// Each is written exactly the way it was when its model learned, down to the odd numbers, because anything else makes it guess.
export const RATE = 16_000
const LONG = 400,
  STEP = 160,
  SIZE = 512,
  HALF = SIZE / 2
const mel = (hz: number) => 1_127 * Math.log(1 + hz / 700),
  hzOf = (i: number) => (i * RATE) / SIZE

const turnRe = Float64Array.from({ length: HALF }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE)),
  turnIm = Float64Array.from({ length: HALF }, (_, i) => -Math.sin((2 * Math.PI * i) / SIZE))
const re = new Float64Array(SIZE),
  im = new Float64Array(SIZE)
/** From a piece of sound to its heights, in place. */
function fft() {
  for (let i = 1, j = 0; i < SIZE; i += 1) {
    let bit = SIZE >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j]!, re[i]!]
      ;[im[i], im[j]] = [im[j]!, im[i]!]
    }
  }
  for (let long = 2; long <= SIZE; long <<= 1) {
    const half = long >> 1,
      hop = SIZE / long
    for (let from = 0; from < SIZE; from += long)
      for (let k = 0; k < half; k += 1) {
        const a = from + k,
          b = a + half,
          wr = turnRe[k * hop]!,
          wi = turnIm[k * hop]!,
          xr = re[b]! * wr - im[b]! * wi,
          xi = re[b]! * wi + im[b]! * wr
        re[b] = re[a]! - xr
        im[b] = im[a]! - xi
        re[a]! += xr
        im[a]! += xi
      }
  }
}

type Bank = { from: number; is: Float64Array }[]
/** So many heights, each a hill that begins where the one before it is highest. */
const bankOf = (count: number, lowHz: number, highHz: number): Bank => {
  const low = mel(lowHz),
    step = (mel(highHz) - low) / (count + 1)
  return Array.from({ length: count }, (_, b) => {
    const left = low + b * step,
      right = left + 2 * step,
      is: number[] = []
    let from = 0
    for (let i = 1; i <= HALF; i += 1) {
      const at = mel(hzOf(i))
      if (at <= left || at >= right) continue
      if (!is.length) from = i
      is.push(Math.min(at - left, right - at) / step)
    }
    return { from, is: Float64Array.from(is) }
  })
}

/* ---------- for whose voice it is ---------- */

export const VOICE_HEIGHTS = 80
const hamming = Float64Array.from({ length: LONG }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (LONG - 1))),
  voices = bankOf(VOICE_HEIGHTS, 20, RATE / 2)
/** As Kaldi writes it down, and with what's always there (the microphone, the room) taken out. */
export function voiceHeights(sound: Float32Array): { frames: number; is: Float32Array } {
  const frames = Math.max(0, Math.floor((sound.length - LONG) / STEP) + 1),
    is = new Float32Array(frames * VOICE_HEIGHTS),
    usual = new Float64Array(VOICE_HEIGHTS),
    loud = 32_768
  for (let f = 0; f < frames; f += 1) {
    re.fill(0)
    im.fill(0)
    let mean = 0
    for (let i = 0; i < LONG; i += 1) mean += (sound[f * STEP + i]! * loud) / LONG
    for (let i = 0; i < LONG; i += 1)
      re[i] =
        (sound[f * STEP + i]! * loud - mean - 0.97 * (sound[f * STEP + Math.max(0, i - 1)]! * loud - mean)) *
        hamming[i]!
    fft()
    for (let b = 0; b < VOICE_HEIGHTS; b += 1) {
      const { from, is: hill } = voices[b]!
      let sum = 0
      for (let i = 0; i < hill.length; i += 1) sum += hill[i]! * (re[from + i]! ** 2 + im[from + i]! ** 2)
      const its = Math.log(Math.max(sum, 1.192_092_9e-7))
      is[f * VOICE_HEIGHTS + b] = its
      usual[b]! += its / frames
    }
  }
  for (let i = 0; i < is.length; i += 1) is[i]! -= usual[i % VOICE_HEIGHTS]!
  return { frames, is }
}

/* ---------- for what a sound is ---------- */

export const SOUND_HEIGHTS = 64,
  SOUND_FRAMES = 96,
  SOUND_SAMPLES = LONG + (SOUND_FRAMES - 1) * STEP
const hann = Float64Array.from({ length: LONG }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / LONG)),
  sounds = bankOf(SOUND_HEIGHTS, 125, 7_500)
/** One look: 96 hundredths of a second. */
export function soundHeights(sound: Float32Array): Float32Array {
  const is = new Float32Array(SOUND_FRAMES * SOUND_HEIGHTS)
  for (let f = 0; f < SOUND_FRAMES; f += 1) {
    re.fill(0)
    im.fill(0)
    for (let i = 0; i < LONG; i += 1) re[i] = (sound[f * STEP + i] ?? 0) * hann[i]!
    fft()
    for (let b = 0; b < SOUND_HEIGHTS; b += 1) {
      const { from, is: hill } = sounds[b]!
      let sum = 0
      for (let i = 0; i < hill.length; i += 1) sum += hill[i]! * Math.hypot(re[from + i]!, im[from + i]!)
      is[f * SOUND_HEIGHTS + b] = Math.log(sum + 0.001)
    }
  }
  return is
}
