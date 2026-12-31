// Looks for hands and faces, on this device and away from the page's own thread, so the picture never stutters. Nothing it sees leaves the device.
import { FaceDetector, FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision'
import type { Face } from './cut.ts'
import { HAND_FILES } from './hand-files.ts'
import { COVERED, TOO_DARK } from './numbers.ts'
import type { Point, Side } from './watching.ts'

/** `turned` is 0 when somebody looks straight at the camera, and about 0.3 with the head half turned. */
export type SeenFace = Face & { turned: number }
export type Order = { files: string } | { picture: ImageBitmap; find: 'hands' | 'faces' }
export type Answer =
  | { now: 'ready' }
  | { now: 'broken'; why: string }
  | { now: 'hands'; hands: Point[][]; whose: Side[]; dark: boolean; covered: boolean }
  | { now: 'faces'; faces: SeenFace[] }

type OwnScope = { import?: (url: string) => Promise<unknown>; importScripts?: (...urls: string[]) => void }
const scope = globalThis as unknown as OwnScope
// The library loads its own code by address, which a bundler would otherwise try to find.
scope.import = (url) => import(/* turbopackIgnore: true */ /* webpackIgnore: true */ /* @vite-ignore */ url)
// It tries the old way first, and the line above only after a TypeError. Some builds start this as an old-style worker,
// where the old way fails differently and the library gives up. So for its own files the answer is no, at once.
const theOldWay = scope.importScripts
scope.importScripts = (...urls) => {
  if (urls.some((url) => String(url).includes(HAND_FILES))) throw new TypeError('Loaded with import() instead')
  theOldWay?.apply(scope, urls)
}

const say = (answer: Answer) => postMessage(answer)
let hands: GestureRecognizer | undefined, faces: Promise<FaceDetector> | undefined
let address = ''

const make = <T>(one: (delegate: 'GPU' | 'CPU') => Promise<T>) => one('GPU').catch(() => one('CPU'))

async function start(files: string) {
  address = `${files}${HAND_FILES}`
  const library = await FilesetResolver.forVisionTasks(address, true)
  hands = await make((delegate) =>
    GestureRecognizer.createFromOptions(library, {
      baseOptions: { modelAssetPath: `${address}/gesture_recognizer.task`, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
    }),
  )
  await warmUp(hands).catch(() => {})
}

/**
 * The first hand ever seen takes most of a second, and the picture skips while it does. Better now than on somebody's first sign.
 * It has to be a picture with hands in it, and then an empty one, so that these hands are forgotten.
 */
async function warmUp(finder: GestureRecognizer) {
  const some = await createImageBitmap(await (await fetch(`${address}/warm-up.webp`)).blob())
  const none = new OffscreenCanvas(some.width, some.height)
  none.getContext('2d')?.fillRect(0, 0, some.width, some.height)
  const now = performance.now()
  for (const [i, picture] of [some, some, none].entries())
    finder.recognizeForVideo(picture as unknown as HTMLCanvasElement, now + i)
}

async function makeFaces() {
  // Its loader clears itself away once a finder has started, and a file only ever runs once under one address.
  const { wasmLoaderPath, ...rest } = await FilesetResolver.forVisionTasks(address, true)
  return make((delegate) =>
    FaceDetector.createFromOptions(
      { ...rest, wasmLoaderPath: `${wasmLoaderPath}?faces` },
      { baseOptions: { modelAssetPath: `${address}/blaze_face_short_range.tflite`, delegate }, runningMode: 'VIDEO' },
    ),
  )
}

const small = new OffscreenCanvas(32, 24),
  pen = small.getContext('2d', { willReadFrequently: true })
function lightIn(picture: ImageBitmap) {
  if (!pen) return { dark: false, covered: false }
  pen.drawImage(picture, 0, 0, small.width, small.height)
  const { data } = pen.getImageData(0, 0, small.width, small.height)
  let sum = 0
  for (let i = 0; i < data.length; i += 4) sum += data[i]! + data[i + 1]! + data[i + 2]!
  const light = sum / (data.length * 0.75)
  return { dark: light < TOO_DARK, covered: light < COVERED }
}

function findHands(picture: ImageBitmap) {
  const { landmarks = [], handedness = [] } =
    hands?.recognizeForVideo(picture as unknown as HTMLCanvasElement, performance.now()) ?? {}
  say({
    now: 'hands',
    hands: landmarks.map((points) => points.map(({ x, y }) => ({ x, y }))),
    whose: handedness.map(([side]) => (side?.categoryName === 'Left' ? 'left' : 'right')),
    ...lightIn(picture),
  })
}

/** Its points are the right eye, the left eye, the tip of the nose, and three more. */
async function findFaces(picture: ImageBitmap) {
  const { detections } = (await (faces ??= makeFaces())).detectForVideo(
    picture as unknown as HTMLCanvasElement,
    performance.now(),
  )
  say({
    now: 'faces',
    faces: detections.flatMap(({ boundingBox: box, keypoints: [right, left, nose] }) =>
      box && right && left && nose
        ? {
            x: (box.originX + box.width / 2) / picture.width,
            y: (box.originY + box.height / 2) / picture.height,
            width: box.width / picture.width,
            turned: (nose.x - (right.x + left.x) / 2) / Math.max(1e-6, Math.abs(left.x - right.x)),
          }
        : [],
    ),
  })
}

addEventListener('message', async ({ data }: MessageEvent<Order>) => {
  if ('files' in data)
    return start(data.files).then(
      () => say({ now: 'ready' }),
      (error: unknown) => say({ now: 'broken', why: String(error) }),
    )
  try {
    if (data.find === 'hands') findHands(data.picture)
    else await findFaces(data.picture)
  } catch (error) {
    say(
      data.find === 'hands'
        ? { now: 'hands', hands: [], whose: [], dark: false, covered: false }
        : { now: 'faces', faces: [] },
    )
    console.error('A picture could not be looked at.', error)
  } finally {
    data.picture.close()
  }
})
