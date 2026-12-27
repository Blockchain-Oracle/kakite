// Finds hands in the camera picture, on this computer, away from the page's own thread.
import { FaceDetector, FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision'
import { HAND_FILES, TOO_DARK, WAVE } from '../constants/signing'
import type { Point, Sight } from './watch'
import type { Face, Look } from './wave'

/** Why the finder couldn't start. */
export type Failed = { failed: string }
/** What to look for in the camera: hands, so many times a second, or somebody waving. */
export type LookFor = { perSecond: number } | { wave: true }
export type Order = { files: string; isForFilm: boolean } | ({ frames: ReadableStream<VideoFrame> } & LookFor) | ({ frame: VideoFrame } & LookFor) | FilmFrame
export type WaveSight = Look & { dark: boolean }
/** A picture from a film that's looked through as fast as it goes. Each gets one answer, marked the same way. */
type FilmFrame = { frame: VideoFrame; isFilm: true }
/** No `hands` at all: this picture couldn't be looked at, which isn't the same as seeing none. */
export type FilmSight = { hands?: Point[][]; isFilm: true }

type WorkerScope = { import?: (url: string) => Promise<unknown>; importScripts?: (...urls: string[]) => void }
const scope = globalThis as unknown as WorkerScope
// The library loads its own code by address, which a bundler would otherwise try to resolve.
scope.import = (url) => import(/* turbopackIgnore: true */ /* webpackIgnore: true */ /* @vite-ignore */ url)
// It tries the old way first, and uses the line above only after a TypeError. Some builds start this file as an old-style
// worker, where the old way fails with a different error and the library gives up. So for its own files, say no at once.
const loadOldWay = scope.importScripts
scope.importScripts = (...urls) => {
  if (urls.some((url) => String(url).includes(HAND_FILES))) throw new TypeError('Loaded with import() instead')
  loadOldWay?.apply(scope, urls)
}

let finder: Promise<GestureRecognizer> | undefined
let faceFinder: Promise<FaceDetector> | undefined
let base = ''
let lastHand = -Infinity
let lastLook = 0
let dark = false
let lastBrightness = 0
const thumbnail = new OffscreenCanvas(32, 24)
const pen = thumbnail.getContext('2d', { willReadFrequently: true })

async function makeFaceFinder() {
  // Its loader clears itself away once a finder has started, and a file is only ever run once under one address.
  const { wasmLoaderPath, ...rest } = await FilesetResolver.forVisionTasks(`${base}${HAND_FILES}`, true)
  const files = { ...rest, wasmLoaderPath: `${wasmLoaderPath}?faces` }
  const make = (delegate: 'GPU' | 'CPU') => FaceDetector.createFromOptions(files, { baseOptions: { modelAssetPath: `${base}${HAND_FILES}/blaze_face_short_range.tflite`, delegate }, runningMode: 'VIDEO' })
  return make('GPU').catch(() => make('CPU'))
}

async function makeFinder(runningMode: 'VIDEO' | 'IMAGE') {
  const files = await FilesetResolver.forVisionTasks(`${base}${HAND_FILES}`, true)
  const make = (delegate: 'GPU' | 'CPU') =>
    GestureRecognizer.createFromOptions(files, {
      baseOptions: { modelAssetPath: `${base}${HAND_FILES}/gesture_recognizer.task`, delegate },
      runningMode,
      numHands: 2,
    })
  const made = await make('GPU').catch(() => make('CPU'))
  if (runningMode === 'VIDEO') await warmUp(made, `${base}${HAND_FILES}/warm-up.webp`).catch(() => {})
  return made
}

/**
 * The first hand ever seen takes most of a second, and the video skips while it does. Better now than on someone's first sign.
 * It has to be a picture with hands in it: on an empty one, only the first of the three steps runs.
 */
async function warmUp(made: GestureRecognizer, address: string) {
  const hands = await createImageBitmap(await (await fetch(address)).blob())
  const empty = new OffscreenCanvas(hands.width, hands.height)
  empty.getContext('2d')?.fillRect(0, 0, hands.width, hands.height)
  const now = performance.now()
  // Finding hands and following them are different steps. The empty picture makes it forget these ones.
  for (const [i, picture] of [hands, hands, empty].entries())
    made.recognizeForVideo(picture as unknown as HTMLCanvasElement, now + i)
}

function isDark(frame: VideoFrame, now: number) {
  if (!pen || now - lastBrightness < 1_000) return dark
  lastBrightness = now
  pen.drawImage(frame, 0, 0, thumbnail.width, thumbnail.height)
  const { data } = pen.getImageData(0, 0, thumbnail.width, thumbnail.height)
  let sum = 0
  for (let i = 0; i < data.length; i += 4) sum += (data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)
  dark = sum / (data.length * 0.75) < TOO_DARK
  return dark
}

/** Every picture is looked at afresh. A quarter of a second apart, following a hand from the last one ends on things that aren't hands. */
async function lookAtFilm(frame: VideoFrame) {
  let hands: Point[][] | undefined
  try {
    const found = (await finder)?.recognize(frame as unknown as HTMLVideoElement)
    hands = found?.landmarks.map((points) => points.map(({ x, y }): Point => ({ x, y })))
  } catch (error) {
    console.error('A picture of the film could not be looked at.', error)
  } finally {
    frame.close()
    postMessage({ hands, isFilm: true } satisfies FilmSight)
  }
}

/** Its points are the right eye, the left eye, the tip of the nose, and three more. */
async function facesIn(frame: VideoFrame, now: number, shape: number): Promise<Face[]> {
  const { detections } = (await faceFinder)?.detectForVideo(frame as unknown as HTMLVideoElement, now) ?? { detections: [] }
  return detections.flatMap(({ boundingBox: box, keypoints: [right, left, nose] }) =>
    box && right && left && nose
      ? {
          x: ((box.originX + box.width / 2) / frame.displayWidth) * shape,
          y: (box.originY + box.height / 2) / frame.displayHeight,
          width: (box.width / frame.displayWidth) * shape,
          turned: (nose.x - (right.x + left.x) / 2) / Math.max(1e-6, Math.abs(left.x - right.x)),
        }
      : [],
  )
}

/** Faces are only looked for once there's a hand, so an empty room costs next to nothing. */
async function lookForWave(frame: VideoFrame) {
  const now = performance.now()
  try {
    const { idle, near } = WAVE.looksPerSecond
    if (now - lastLook < 1_000 / (now - lastHand < WAVE.nearForMs ? near : idle) - 5) return
    lastLook = now
    // Ready before the first look is answered, so "watching" is only said when it's true.
    await (faceFinder ??= makeFaceFinder())
    const shape = frame.displayWidth / frame.displayHeight
    const hands = ((await finder)?.recognizeForVideo(frame as unknown as HTMLVideoElement, now).landmarks ?? []).map((points) => points.map(({ x, y }): Point => ({ x, y })))
    if (hands.length > 0) lastHand = now
    postMessage({ hands, faces: hands.length > 0 ? await facesIn(frame, now, shape) : [], shape, dark: isDark(frame, now) } satisfies WaveSight)
  } catch (error) {
    postMessage({ failed: String(error) } satisfies Failed)
  } finally {
    frame.close()
  }
}

async function look(frame: VideoFrame, order: LookFor) {
  if ('wave' in order) return lookForWave(frame)
  const { perSecond } = order
  const now = performance.now()
  try {
    if (now - lastLook < 1_000 / perSecond - 5) return
    lastLook = now
    const found = (await finder)?.recognizeForVideo(frame as unknown as HTMLVideoElement, now)
    const hands = (found?.landmarks ?? []).map((points) => points.map(({ x, y }): Point => ({ x, y })))
    postMessage({ hands, dark: isDark(frame, now) } satisfies Sight)
  } finally {
    frame.close()
  }
}

addEventListener('message', async ({ data }: MessageEvent<Order>) => {
  if ('files' in data) {
    base = data.files
    finder = makeFinder(data.isForFilm ? 'IMAGE' : 'VIDEO')
    finder.then(
      () => postMessage('ready'),
      (error: unknown) => postMessage({ failed: String(error) } satisfies Failed),
    )
  } else if ('isFilm' in data) {
    await lookAtFilm(data.frame)
  } else if ('frame' in data) {
    await look(data.frame, data)
  } else {
    const reader = data.frames.getReader()
    for (let next = await reader.read(); !next.done; next = await reader.read()) await look(next.value, data)
  }
})
