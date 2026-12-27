// The page's side of the hand finder. Signing never waits for it: without it, Stop still works.
import { HANDS_SEEN_PER_SECOND, WAVE } from '../constants/signing'
import type { Failed, FilmSight, LookFor, Order, WaveSight } from './hands.worker'
import type { Point, Sight } from './watch'

type Finder = { worker: Worker; ready: Promise<boolean> }
let finder: Finder | undefined
// A film is looked through as fast as it goes, by a finder of its own, so signing never has to wait for it.
let filmFinder: Finder | undefined

/** Safe to call often. The files are 9 MB on the way, so call it once the page is usable, and never beside something they're waiting for. */
export function loadHandFinder(): Promise<boolean> {
  finder ??= startFinder()
  return finder.ready
}

/** It's here, or on its way. */
export const hasHandFinder = () => finder !== undefined

function startFinder(isForFilm = false): Finder {
  const worker = new Worker(new URL('./hands.worker.ts', import.meta.url), { type: 'module', name: 'hands' })
  const ready = new Promise<boolean>((resolve) => {
    // Nobody is held up by this, so without a line here it could stay broken unnoticed.
    const giveUp = (why: string) => {
      console.error('The hand finder could not start.', why)
      worker.terminate()
      // Often it's only the connection. The next time it's wanted, it tries again. A film asks for every picture, so it waits for the next film.
      if (finder?.worker === worker) finder = undefined
      resolve(false)
    }
    worker.addEventListener('error', ({ message }) => giveUp(message), { once: true })
    worker.addEventListener('message', ({ data }: MessageEvent<'ready' | Failed>) => (data === 'ready' ? resolve(true) : giveUp(data.failed)), { once: true })
  })
  worker.postMessage({ files: location.origin, isForFilm } satisfies Order)
  return { worker, ready }
}

/** Looks for hands in a camera track until told to stop. */
export const followHands = (track: MediaStreamTrack, onSight: (sight: Sight) => void, perSecond: number = HANDS_SEEN_PER_SECOND) => follow(track, { perSecond }, onSight)
/** Looks for somebody waving, seldom until there's a hand to look at. */
export const followWaves = (track: MediaStreamTrack, onSight: (sight: WaveSight | Failed) => void) => follow(track, { wave: true }, onSight)

function follow<Seen>(track: MediaStreamTrack, order: LookFor, onSight: (sight: Seen) => void): () => void {
  let over = false
  let stop: (() => void) | undefined
  void loadHandFinder().then((ready) => {
    if (!ready || over || !finder) return
    const { worker } = finder
    const quiet = new AbortController()
    worker.addEventListener(
      'message',
      ({ data }: MessageEvent<Seen>) => onSight(data),
      { signal: quiet.signal },
    )
    const stopFrames = sendFrames(track.clone(), worker, order)
    stop = () => {
      quiet.abort()
      stopFrames()
    }
  })
  return () => {
    over = true
    stop?.()
  }
}

/** Where the hands are in one picture of a film. Ask for the next one only after this one is answered. Nothing, if the finder can't run here. */
export async function handsIn(frame: VideoFrame): Promise<Point[][] | undefined> {
  filmFinder ??= startFinder(true)
  const { worker, ready } = filmFinder
  if (!(await ready)) {
    frame.close()
    return undefined
  }
  return new Promise((resolve) => {
    worker.addEventListener('message', ({ data }: MessageEvent<FilmSight>) => resolve(data.hands), { once: true })
    worker.postMessage({ frame, isFilm: true } satisfies Order, [frame])
  })
}

/** Gives its memory back when a film has been looked through. */
export function letFilmFinderGo() {
  filmFinder?.worker.terminate()
  filmFinder = undefined
}

type FrameSource = new (init: { track: MediaStreamTrack; maxBufferSize: number }) => { readable: ReadableStream<VideoFrame> }

function sendFrames(track: MediaStreamTrack, worker: Worker, order: LookFor) {
  const Source = (globalThis as { MediaStreamTrackProcessor?: FrameSource }).MediaStreamTrackProcessor
  if (Source) {
    // Chrome and Electron: the frames never touch the page's own thread.
    const { readable } = new Source({ track, maxBufferSize: 1 })
    worker.postMessage({ frames: readable, ...order } satisfies Order, [readable])
    return () => track.stop()
  }
  const player = document.createElement('video')
  player.muted = true
  player.playsInline = true
  player.srcObject = new MediaStream([track])
  void player.play().catch(() => {})
  const timer = setInterval(() => {
    if (player.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
    const frame = new VideoFrame(player)
    worker.postMessage({ frame, ...order } satisfies Order, [frame])
  }, 1_000 / ('wave' in order ? WAVE.looksPerSecond.near : order.perSecond))
  return () => {
    clearInterval(timer)
    track.stop()
  }
}
