// Listens for a knock, a bell, a baby and whatever they taught, on this device and away from the page's own thread. It has the last second of sound, and keeps none.
import type * as Ort from 'onnxruntime-web'
import { SOUND_FRAMES, SOUND_HEIGHTS, SOUND_SAMPLES, RATE, soundHeights } from './heights.ts'
import { lookOf, type SoundLook } from './known-sounds.ts'
import { LISTENS } from './numbers.ts'
import { VOICE_FILES } from './voice-files.ts'

/** `all`: the quiet moments too, for a lesson. */
export type SoundOrder =
  | { files: string; everyMs: number; all: boolean }
  | { sound: Float32Array; end: number; /** Whose sound it is, when there are several. */ of?: string }
  | { over: string }
export type SoundNews = { now: 'ready' } | { now: 'broken'; why: string } | { now: 'look'; look: SoundLook; of: string }

const say = (what: SoundNews, bring: Transferable[] = []) => postMessage(what, { transfer: bring })
/** One ear for each sound, so two of them never get mixed up. */
type One = { last: Float32Array; filled: number; since: number; loudAt: number; isLooking: boolean }
const ears = new Map<string, One>(),
  newOne = (): One => ({
    last: new Float32Array(SOUND_SAMPLES),
    filled: 0,
    since: 0,
    loudAt: -Infinity,
    isLooking: false,
  })
let ort: typeof Ort | undefined,
  model: Ort.InferenceSession | undefined,
  everyMs = 0,
  isAll = false
/** The model does one thing after the other. */
let turn: Promise<unknown> = Promise.resolve()
/** What came while the model was still on its way: a short message is over by then. */
type Piece = { sound: Float32Array; end: number; of: string }
let waits: Piece[] | undefined = []
const WAITS_MS = 10_000
async function catchUp() {
  // One after the other, or a look would be left out while the one before it is still going on.
  for (let one = waits?.shift(); one; one = waits?.shift()) {
    hear(one)
    await turn
  }
  waits = undefined
}

async function start({ files, ...how }: Extract<SoundOrder, { files: string }>) {
  const address = `${files}${VOICE_FILES}`
  ;({ everyMs, all: isAll } = how)
  ort = (await import(
    /* turbopackIgnore: true */ /* webpackIgnore: true */ /* @vite-ignore */ `${address}/ort.wasm.bundle.min.mjs`
  )) as typeof Ort
  ort.env.wasm.numThreads = 1
  ort.env.logLevel = 'error'
  const file = await fetch(`${address}/sounds.onnx`)
  if (!file.ok) throw new Error(`sounds: ${file.status}`)
  model = await ort.InferenceSession.create(new Uint8Array(await file.arrayBuffer()), { executionProviders: ['wasm'] })
}

/** How loud, in decibels under full. */
const loudness = (sound: Float32Array) => {
  let power = 0
  for (const one of sound) power += one * one
  return 10 * Math.log10(power / Math.max(1, sound.length) + 1e-12)
}
function hear({ sound, end, of }: Piece) {
  const its = sound.length > SOUND_SAMPLES ? sound.subarray(-SOUND_SAMPLES) : sound,
    ear = ears.get(of) ?? newOne()
  ears.set(of, ear)
  ear.last.copyWithin(0, its.length)
  ear.last.set(its, SOUND_SAMPLES - its.length)
  ear.filled = Math.min(SOUND_SAMPLES, ear.filled + its.length)
  ear.since += its.length
  if (loudness(its) > LISTENS.silence) ear.loudAt = end
  if (!model || ear.isLooking || ear.filled < SOUND_SAMPLES || ear.since < (everyMs / 1_000) * RATE) return
  // In a silent room nothing is worked out, so it costs next to nothing.
  if (!isAll && end - ear.loudAt > (SOUND_SAMPLES / RATE) * 1_000) return
  ear.since = 0
  ear.isLooking = true
  turn = turn
    .then(() => lookAt(ear.last.slice(), end, of))
    .catch((error: unknown) => console.error('A moment of sound could not be looked at.', error))
    .then(() => {
      ear.isLooking = false
    })
}
async function lookAt(now: Float32Array, end: number, of: string) {
  if (!model) return
  const { scores, embedding } = await model.run({
      patches: new ort!.Tensor('float32', soundHeights(now), [1, SOUND_FRAMES, SOUND_HEIGHTS]),
    }),
    look = lookOf(end, loudness(now), scores!.data as Float32Array, embedding!.data as Float32Array)
  if (ears.has(of)) say({ now: 'look', look, of }, [look.print.buffer as ArrayBuffer])
}

addEventListener('message', ({ data }: MessageEvent<SoundOrder>) => {
  if ('files' in data)
    return void start(data).then(
      async () => {
        say({ now: 'ready' })
        await catchUp()
      },
      (error: unknown) => say({ now: 'broken', why: String(error) }),
    )
  if ('over' in data) return void ears.delete(data.over)
  const piece = { sound: data.sound, end: data.end, of: data.of ?? '' }
  if (!waits) return hear(piece)
  waits = [...waits.filter(({ end }) => piece.end - end < WAITS_MS), piece]
})
