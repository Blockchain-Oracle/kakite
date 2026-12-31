// Listens for who's talking and what else can be heard, on this device and away from the page's own thread. No sound leaves it, and none is kept: it has the last ten seconds.
import type * as Ort from 'onnxruntime-web'
import { angerIn } from './anger.ts'
import { effortOf, sincePause, type HeardEffort } from './effort.ts'
import {
  RATE,
  SOUND_FRAMES,
  SOUND_HEIGHTS,
  SOUND_SAMPLES,
  soundHeights,
  VOICE_HEIGHTS,
  voiceHeights,
} from './heights.ts'
import { ANGER, EFFORT, LISTENS, WHO } from './numbers.ts'
import { heardIn, type HeardSound } from './sounds.ts'
import { VOICE_FILES } from './voice-files.ts'
import type { VoiceLook } from './who.ts'

/** `end`: when the last of it was heard, on the page's own clock. */
export type VoiceOrder =
  | { files: string; /** They're on this device already, so nobody waits for them. */ isHere: boolean }
  | { sound: Float32Array; end: number }
  | { /** They want the guess at who's angry. Without that, nothing for it is counted. */ feels: boolean }
export type Listened =
  | { now: 'ready' }
  | { now: 'broken'; why: string }
  | { now: 'slow' }
  | { now: 'voices'; look: VoiceLook; efforts: (HeardEffort | undefined)[] }
  | {
      now: 'sounds'
      at: number
      heard: HeardSound[]
      /** How angry it sounds, when it's talk at all. */ anger?: number
    }

const say = (what: Listened) => postMessage(what)
/** Its own first and last voice, and pairs of them. */
const VOICES_IN: readonly (readonly number[])[] = [[], [0], [1], [2], [0, 1], [0, 2], [1, 2]],
  CLASSES = VOICES_IN.length,
  THREE = [0, 1, 2] as const
const WINDOW = (WHO.windowMs / 1_000) * RATE,
  TALK = 0

let feels = false,
  ort: typeof Ort | undefined,
  address = '',
  turns: Ort.InferenceSession | undefined
const opened = new Map<string, Promise<Ort.InferenceSession | undefined>>()
async function open(name: 'turns' | 'prints' | 'sounds') {
  const file = await fetch(`${address}/${name}.onnx`)
  if (!file.ok) throw new Error(`${name}: ${file.status}`)
  return ort!.InferenceSession.create(new Uint8Array(await file.arrayBuffer()), { executionProviders: ['wasm'] })
}
/** Fetched when it's needed for the first time. Without it the rest goes on, and a while later it's tried again. */
const later = (name: 'prints' | 'sounds') => {
  if (opened.has(name)) return
  opened.set(
    name,
    open(name).catch((error: unknown) => {
      console.error('A model could not be opened.', error)
      setTimeout(() => {
        opened.delete(name)
        if (name === 'sounds') later(name)
      }, LISTENS.againAfterMs)
      return undefined
    }),
  )
}

async function start(files: string, isHere: boolean) {
  address = `${files}${VOICE_FILES}`
  // The library finds its own big file beside itself, so no bundler has to know about it.
  ort = (await import(
    /* turbopackIgnore: true */ /* webpackIgnore: true */ /* @vite-ignore */ `${address}/ort.wasm.bundle.min.mjs`
  )) as typeof Ort
  ort.env.wasm.numThreads = 1
  ort.env.logLevel = 'error'
  turns = await open('turns')
  later('sounds')
  if (isHere) later('prints')
}

/* ---------- the last ten seconds ---------- */

const last = new Float32Array(WINDOW)
/** Until when a voice was heard alone, so somebody who only talks after a long pause is still somebody who may be new. */
let aloneUntil = -Infinity
let end = 0,
  filled = 0,
  sinceLook = 0,
  sinceSound = 0,
  voiceAt = -Infinity,
  isLooking = false,
  everyMs: number = LISTENS.everyMs[0],
  tooSlow = 0
function hear(sound: Float32Array, at: number) {
  const its = sound.length > WINDOW ? sound.subarray(-WINDOW) : sound,
    gap = end ? at - (sound.length / RATE) * 1_000 - end : 0
  // The microphone was gone for a while. What was said before that isn't what's said now, so there's silence between them.
  if (gap > LISTENS.breakMs) {
    const quiet = Math.min(WINDOW, Math.round((gap / 1_000) * RATE))
    last.copyWithin(0, quiet)
    last.fill(0, WINDOW - quiet)
  }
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
    if (sinceSound >= (LISTENS.soundEveryMs / 1_000) * RATE) {
      sinceSound = 0
      if (end - voiceAt < LISTENS.quietAfterMs) await hearSounds()
    }
    // Nobody has made a sound for a while, so there's nothing new to find out.
    if (sinceLook >= (everyMs / 1_000) * RATE) {
      sinceLook = 0
      if (end - voiceAt < LISTENS.quietAfterMs) await hearVoices()
    }
  } catch (error) {
    console.error('A moment of sound could not be looked at.', error)
  } finally {
    isLooking = false
  }
}

async function hearSounds() {
  const model = opened.get('sounds') && (await Promise.race([opened.get('sounds'), undefined]))
  if (!model || filled < SOUND_SAMPLES) return
  const at = end,
    { scores, embedding } = await model.run({
      patches: new ort!.Tensor('float32', soundHeights(last.subarray(WINDOW - SOUND_SAMPLES)), [
        1,
        SOUND_FRAMES,
        SOUND_HEIGHTS,
      ]),
    }),
    its = scores!.data as Float32Array,
    heard = heardIn(its),
    isTalk = its[TALK]! > ANGER.talks
  if (heard.length || (isTalk && feels))
    say({ now: 'sounds', at, heard, ...(isTalk && feels && { anger: angerIn(embedding!.data as Float32Array) }) })
}

async function hearVoices() {
  const began = performance.now(),
    at = end,
    sound = last.slice(),
    { logits } = await turns!.run({ input_values: new ort!.Tensor('float32', sound, [1, 1, WINDOW]) })
  const its = logits!.data as Float32Array,
    frames = its.length / CLASSES,
    voices = new Uint8Array(frames),
    step = WINDOW / frames,
    alone: number[][] = [[], [], []]
  for (let f = 0; f < frames; f += 1) {
    let best = 0
    for (let k = 1; k < CLASSES; k += 1) if (its[f * CLASSES + k]! > its[f * CLASSES + best]!) best = k
    voices[f] = best
    const [one, other] = VOICES_IN[best]!
    if (one !== undefined && other === undefined) alone[one]!.push(f)
  }
  // Where a voice talks alone, the newest of it. One voice in all of it doesn't have to be told from another.
  const those = alone.flat(),
    timeOf = (f: number) => at - WHO.windowMs + ((f + 1) * step * 1_000) / RATE,
    isLater = those.length > 0 && aloneUntil > -Infinity && timeOf(Math.min(...those)) > aloneUntil + LISTENS.breakMs
  if (alone.filter((one) => one.length).length > 1 || isLater) later('prints')
  if (those.length) aloneUntil = timeOf(Math.max(...those))
  const model = opened.get('prints') && (await Promise.race([opened.get('prints'), undefined]))
  const cut = (all: number[], seconds: number) => {
    const newest = all.slice(-Math.round((seconds * RATE) / step)),
      size = Math.floor(step),
      piece = new Float32Array(newest.length * size)
    newest.forEach((f, i) => piece.set(sound.subarray(Math.round(f * step), Math.round(f * step) + size), i * size))
    return piece
  }
  const prints: VoiceLook['prints'][number][] = [],
    efforts: (HeardEffort | undefined)[] = [],
    many = (ms: number) => Math.round(((ms / 1_000) * RATE) / step)
  for (const voice of THREE) {
    const all = alone[voice]!,
      seconds = (all.length * step) / RATE,
      isNow = all.length > 0 && all.at(-1)! > frames - (everyMs / WHO.windowMs) * frames
    const newest = isNow ? sincePause(all, many(EFFORT.pauseMs)).slice(-many(LISTENS.effortS * 1_000)) : [],
      effort = newest.length > many(LISTENS.leastS * 1_000) ? effortOf(cut([...newest], LISTENS.effortS)) : undefined
    efforts.push(effort && { ...effort, from: timeOf(newest[0]!), at: timeOf(newest.at(-1)!) })
    if (!model || seconds < LISTENS.leastS) {
      prints.push(undefined)
      continue
    }
    const { frames: count, is } = voiceHeights(cut(all, LISTENS.printS)),
      got = await model.run({ [model.inputNames[0]!]: new ort!.Tensor('float32', is, [1, count, VOICE_HEIGHTS]) }),
      print = Float32Array.from(got[model.outputNames[0]!]!.data as Float32Array)
    const long = Math.hypot(...print) || 1
    prints.push({ seconds: Math.min(seconds, LISTENS.printS), is: print.map((one) => one / long) })
  }
  say({ now: 'voices', look: { end: at, voices, prints }, efforts })
  // A slow device looks less often, and one that can't keep up even then leaves it.
  const took = performance.now() - began,
    next = LISTENS.everyMs[LISTENS.everyMs.indexOf(everyMs as never) + 1]
  if (took < everyMs * LISTENS.mostOfTheTime) tooSlow = 0
  else if ((tooSlow += 1) >= LISTENS.slowTimes) {
    tooSlow = 0
    if (next) everyMs = next
    else {
      turns = undefined
      say({ now: 'slow' })
    }
  }
}

addEventListener('message', ({ data }: MessageEvent<VoiceOrder>) => {
  if ('files' in data)
    return void start(data.files, data.isHere).then(
      () => say({ now: 'ready' }),
      (error: unknown) => say({ now: 'broken', why: String(error) }),
    )
  if ('feels' in data) {
    feels = data.feels
    return
  }
  hear(data.sound, data.end)
})
