// Listens for who's talking and what else can be heard, on this device and away from the page's own thread. No sound leaves it, and none is kept: it has the last ten seconds.
import type * as Ort from 'onnxruntime-web'
import { effortOf, type Effort } from './effort.ts'
import { RATE, SOUND_FRAMES, SOUND_HEIGHTS, SOUND_SAMPLES, soundHeights, VOICE_HEIGHTS, voiceHeights } from './heights.ts'
import { LISTENS, WHO } from './numbers.ts'
import { heardIn, type HeardSound } from './sounds.ts'
import { VOICE_FILES } from './voice-files.ts'
import type { VoiceLook } from './who.ts'

/** `end`: when the last of it was heard, on the page's own clock. */
export type VoiceOrder = { files: string; /** They're on this device already, so nobody waits for them. */ isHere: boolean } | { sound: Float32Array; end: number }
export type Listened = { now: 'ready' } | { now: 'broken'; why: string } | { now: 'slow' } | { now: 'voices'; look: VoiceLook; efforts: (Effort | undefined)[] } | { now: 'sounds'; at: number; heard: HeardSound[] }

const say = (what: Listened) => postMessage(what)
/** Its own first and last voice, and pairs of them. */
const VOICES_IN: readonly (readonly number[])[] = [[], [0], [1], [2], [0, 1], [0, 2], [1, 2]], CLASSES = VOICES_IN.length, THREE = [0, 1, 2] as const
const WINDOW = (WHO.windowMs / 1_000) * RATE

let ort: typeof Ort | undefined, address = '', turns: Ort.InferenceSession | undefined
const opened = new Map<string, Promise<Ort.InferenceSession | undefined>>()
async function open(name: 'turns' | 'prints' | 'sounds') {
  const file = await fetch(`${address}/${name}.onnx`)
  if (!file.ok) throw new Error(`${name}: ${file.status}`)
  return ort!.InferenceSession.create(new Uint8Array(await file.arrayBuffer()), { executionProviders: ['wasm'] })
}
/** Fetched when it's needed for the first time. Without it the rest goes on. */
const later = (name: 'prints' | 'sounds') => { const its = opened.get(name) ?? open(name).catch((error: unknown) => { console.error('A model could not be opened.', error); return undefined }); opened.set(name, its); return its }

async function start(files: string, isHere: boolean) {
  address = `${files}${VOICE_FILES}`
  // The library finds its own big file beside itself, so no bundler has to know about it.
  ort = (await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ /* @vite-ignore */ `${address}/ort.wasm.bundle.min.mjs`)) as typeof Ort
  ort.env.wasm.numThreads = 1
  ort.env.logLevel = 'error'
  turns = await open('turns')
  void later('sounds')
  if (isHere) void later('prints')
}

/* ---------- the last ten seconds ---------- */

const last = new Float32Array(WINDOW)
let end = 0, filled = 0, sinceLook = 0, sinceSound = 0, voiceAt = -Infinity, isLooking = false, everyMs: number = LISTENS.everyMs[0], tooSlow = 0
function hear(sound: Float32Array, at: number) {
  const its = sound.length > WINDOW ? sound.subarray(-WINDOW) : sound
  last.copyWithin(0, its.length)
  last.set(its, WINDOW - its.length)
  end = at
  filled = Math.min(WINDOW, filled + its.length)
  sinceLook += its.length
  sinceSound += its.length
  let power = 0
  for (const one of its) power += one * one
  if (10 * Math.log10(power / Math.max(1, its.length) + 1e-12) > LISTENS.silence) voiceAt = at
  void look()
}

async function look() {
  if (isLooking || !turns || filled < RATE) return
  isLooking = true
  try {
    if (sinceSound >= (LISTENS.soundEveryMs / 1_000) * RATE) { sinceSound = 0; if (end - voiceAt < LISTENS.quietAfterMs) await hearSounds() }
    // Nobody has made a sound for a while, so there's nothing new to find out.
    if (sinceLook >= (everyMs / 1_000) * RATE) { sinceLook = 0; if (end - voiceAt < LISTENS.quietAfterMs) await hearVoices() }
  } catch (error) { console.error('A moment of sound could not be looked at.', error) } finally { isLooking = false }
}

async function hearSounds() {
  const model = opened.get('sounds') && (await Promise.race([opened.get('sounds'), undefined]))
  if (!model || filled < SOUND_SAMPLES) return
  const at = end, { scores } = await model.run({ patches: new ort!.Tensor('float32', soundHeights(last.subarray(WINDOW - SOUND_SAMPLES)), [1, SOUND_FRAMES, SOUND_HEIGHTS]) }), heard = heardIn(scores!.data as Float32Array)
  if (heard.length) say({ now: 'sounds', at, heard })
}

async function hearVoices() {
  const began = performance.now(), at = end, sound = last.slice(), { logits } = await turns!.run({ input_values: new ort!.Tensor('float32', sound, [1, 1, WINDOW]) })
  const its = logits!.data as Float32Array, frames = its.length / CLASSES, voices = new Uint8Array(frames), step = WINDOW / frames, alone: number[][] = [[], [], []]
  for (let f = 0; f < frames; f += 1) {
    let best = 0
    for (let k = 1; k < CLASSES; k += 1) if (its[f * CLASSES + k]! > its[f * CLASSES + best]!) best = k
    voices[f] = best
    const [one, other] = VOICES_IN[best]!
    if (one !== undefined && other === undefined) alone[one]!.push(f)
  }
  // Where a voice talks alone, the newest of it. One voice in all of it doesn't have to be told from another.
  const isSomebodyElse = alone.filter((one) => one.length).length > 1
  if (isSomebodyElse) void later('prints')
  const model = opened.get('prints') && (await Promise.race([opened.get('prints'), undefined]))
  const cut = (all: number[], seconds: number) => { const newest = all.slice(-Math.round((seconds * RATE) / step)), size = Math.floor(step), piece = new Float32Array(newest.length * size); newest.forEach((f, i) => piece.set(sound.subarray(Math.round(f * step), Math.round(f * step) + size), i * size)); return piece }
  const prints: VoiceLook['prints'][number][] = [], efforts: (Effort | undefined)[] = []
  for (const voice of THREE) {
    const all = alone[voice]!, seconds = (all.length * step) / RATE, isNow = all.length > 0 && all.at(-1)! > frames - (everyMs / WHO.windowMs) * frames
    efforts.push(isNow && seconds > LISTENS.leastS ? effortOf(cut(all, LISTENS.effortS)) : undefined)
    if (!model || seconds < LISTENS.leastS) { prints.push(undefined); continue }
    const { frames: count, is } = voiceHeights(cut(all, LISTENS.printS)), got = await model.run({ [model.inputNames[0]!]: new ort!.Tensor('float32', is, [1, count, VOICE_HEIGHTS]) }), print = Float32Array.from(got[model.outputNames[0]!]!.data as Float32Array)
    const long = Math.hypot(...print) || 1
    prints.push({ seconds: Math.min(seconds, LISTENS.printS), is: print.map((one) => one / long) })
  }
  say({ now: 'voices', look: { end: at, voices, prints }, efforts })
  // A slow device looks less often, and one that can't keep up even then leaves it.
  const took = performance.now() - began, next = LISTENS.everyMs[LISTENS.everyMs.indexOf(everyMs as never) + 1]
  if (took < everyMs * LISTENS.mostOfTheTime) tooSlow = 0
  else if ((tooSlow += 1) >= LISTENS.slowTimes) { tooSlow = 0; if (next) everyMs = next; else { turns = undefined; say({ now: 'slow' }) } }
}

addEventListener('message', ({ data }: MessageEvent<VoiceOrder>) => {
  if ('files' in data) return void start(data.files, data.isHere).then(() => say({ now: 'ready' }), (error: unknown) => say({ now: 'broken', why: String(error) }))
  hear(data.sound, data.end)
})
