// Listens for a knock, a bell, a baby and whatever they taught, on this device and away from the page's own thread. It has the last second of sound, and keeps none.
import type * as Ort from 'onnxruntime-web'
import { SOUND_FRAMES, SOUND_HEIGHTS, SOUND_SAMPLES, RATE, soundHeights } from './heights.ts'
import { lookOf, type SoundLook } from './known-sounds.ts'
import { LISTENS } from './numbers.ts'
import { VOICE_FILES } from './voice-files.ts'

/** `all`: the quiet moments too, for a lesson. */
export type SoundOrder = { files: string; everyMs: number; all: boolean } | { sound: Float32Array; end: number }
export type SoundNews = { now: 'ready' } | { now: 'broken'; why: string } | { now: 'look'; look: SoundLook }

const say = (what: SoundNews, bring: Transferable[] = []) => postMessage(what, { transfer: bring }), last = new Float32Array(SOUND_SAMPLES)
let ort: typeof Ort | undefined, model: Ort.InferenceSession | undefined, everyMs = 0, isAll = false, filled = 0, since = 0, loudAt = -Infinity, isLooking = false

async function start({ files, ...how }: Extract<SoundOrder, { files: string }>) {
  const address = `${files}${VOICE_FILES}`;
  ({ everyMs, all: isAll } = how)
  ort = (await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ /* @vite-ignore */ `${address}/ort.wasm.bundle.min.mjs`)) as typeof Ort
  ort.env.wasm.numThreads = 1
  ort.env.logLevel = 'error'
  const file = await fetch(`${address}/sounds.onnx`)
  if (!file.ok) throw new Error(`sounds: ${file.status}`)
  model = await ort.InferenceSession.create(new Uint8Array(await file.arrayBuffer()), { executionProviders: ['wasm'] })
}

/** How loud, in decibels under full. */
const loudness = (sound: Float32Array) => { let power = 0; for (const one of sound) power += one * one; return 10 * Math.log10(power / Math.max(1, sound.length) + 1e-12) }
async function hear(sound: Float32Array, end: number) {
  const its = sound.length > SOUND_SAMPLES ? sound.subarray(-SOUND_SAMPLES) : sound
  last.copyWithin(0, its.length)
  last.set(its, SOUND_SAMPLES - its.length)
  filled = Math.min(SOUND_SAMPLES, filled + its.length)
  since += its.length
  if (loudness(its) > LISTENS.silence) loudAt = end
  if (!model || isLooking || filled < SOUND_SAMPLES || since < (everyMs / 1_000) * RATE) return
  // In a silent room nothing is worked out, so it costs next to nothing.
  if (!isAll && end - loudAt > (SOUND_SAMPLES / RATE) * 1_000) return
  since = 0
  isLooking = true
  try {
    const now = last.slice(), { scores, embedding } = await model.run({ patches: new ort!.Tensor('float32', soundHeights(now), [1, SOUND_FRAMES, SOUND_HEIGHTS]) }), look = lookOf(end, loudness(now), scores!.data as Float32Array, embedding!.data as Float32Array)
    say({ now: 'look', look }, [look.print.buffer as ArrayBuffer])
  } catch (error) { console.error('A moment of sound could not be looked at.', error) } finally { isLooking = false }
}

addEventListener('message', ({ data }: MessageEvent<SoundOrder>) => {
  if ('files' in data) return void start(data).then(() => say({ now: 'ready' }), (error: unknown) => say({ now: 'broken', why: String(error) }))
  void hear(data.sound, data.end)
})
