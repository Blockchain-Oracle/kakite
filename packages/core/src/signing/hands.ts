// The page's side of the hand finder. Signing never waits for it: without it, you say yourself when you've finished.
import type { Answer, Order, SeenFace } from './hands.worker.ts'
import { FACES_A_SECOND, HANDS_A_SECOND, HELD_QUALITY, MISSED_AT_MOST_MS } from './numbers.ts'
import type { Picture } from './picture.ts'
import type { Look } from './watching.ts'

type Finder = { worker: Worker; ready: Promise<boolean> }
let finder: Finder | undefined

/** Safe to ask often. It's 9 MB on the way, so ask once somebody is about to sign, and never before. */
export function getHandFinder() {
  finder ??= startFinder()
  return finder.ready
}

function startFinder(): Finder {
  const worker = new Worker(new URL('./hands.worker.ts', import.meta.url), { type: 'module', name: 'hands' })
  const ready = new Promise<boolean>((resolve) => {
    const giveUp = (why: string) => {
      console.error('The hand finder could not start.', why)
      worker.terminate()
      // Often it's only the connection. The next time it's wanted, it tries again.
      finder = undefined
      resolve(false)
    }
    worker.addEventListener('error', ({ message }) => giveUp(message), { once: true })
    worker.addEventListener(
      'message',
      ({ data }: MessageEvent<Answer>) => (data.now === 'broken' ? giveUp(data.why) : resolve(true)),
      { once: true },
    )
  })
  worker.postMessage({ files: location.origin } satisfies Order)
  return { worker, ready }
}

export type Sees = {
  hands?: (look: Look) => void
  faces?: (faces: SeenFace[]) => void
  /** It's there, and it's looking. */
  looking?: () => void
  /** It couldn't start here. */
  blind?: () => void
  /** Asking for this means it first looks at everything it missed on its way, in order, with the time each picture was really taken. This says it's done. */
  caughtUp?: () => void
}

/** Looks a second. It may be changed while it's looking. */
export type Often = { hands: number; faces: number }

/** Looks at the picture until it's told to stop. A look that isn't answered yet is never asked for twice. */
export function lookAt(
  picture: Pick<Picture, 'all' | 'painted'> & { canvas: Picture['canvas'] | Picture['all'] },
  { hands, faces, looking, blind, caughtUp }: Sees,
  often: Often = { hands: HANDS_A_SECOND, faces: FACES_A_SECOND },
) {
  let over = false,
    stop: (() => void) | undefined
  const missed =
    caughtUp && picture.canvas instanceof HTMLCanvasElement
      ? keepWhatItMisses(picture.painted, picture.canvas, often.hands)
      : undefined
  void getHandFinder().then(async (ready) => {
    if (over) return
    if (!ready || !finder) {
      missed?.stop()
      return blind?.()
    }
    looking?.()
    const { worker } = finder
    for (let next = missed?.next(); next; next = missed?.next()) {
      const file = await next.picture,
        seen = file && (await createImageBitmap(file).catch(() => undefined))
      const found = seen && (await lookOnce(worker, seen))
      if (over) return
      if (found)
        hands?.({ at: next.at, hands: found.hands, whose: found.whose, dark: found.dark, covered: found.covered })
    }
    missed?.stop()
    if (missed?.isAll()) caughtUp?.()
    const last = { hands: -Infinity, faces: -Infinity },
      asked = { hands: false, faces: false }
    const ask = async (find: 'hands' | 'faces', from: CanvasImageSource & ImageBitmapSource) => {
      const now = performance.now()
      if (asked[find] || now - last[find] < 1_000 / often[find] - 8) return
      last[find] = now
      asked[find] = true
      const seen = await createImageBitmap(from).catch(() => undefined)
      if (!seen || over) {
        seen?.close()
        asked[find] = false
        return
      }
      worker.postMessage({ picture: seen, find } satisfies Order, [seen])
    }
    const heard = ({ data }: MessageEvent<Answer>) => {
      if (data.now === 'hands') {
        asked.hands = false
        hands?.({ at: last.hands, hands: data.hands, whose: data.whose, dark: data.dark, covered: data.covered })
      }
      if (data.now === 'faces') {
        asked.faces = false
        faces?.(data.faces)
      }
    }
    worker.addEventListener('message', heard)
    const unhear = picture.painted(() => {
      if (hands) void ask('hands', picture.canvas)
      if (faces) void ask('faces', picture.all)
    })
    stop = () => {
      worker.removeEventListener('message', heard)
      unhear()
    }
  })
  return () => {
    over = true
    missed?.stop()
    stop?.()
  }
}

/** As files, because a minute of plain pictures wouldn't fit in a phone. */
function keepWhatItMisses(painted: Picture['painted'], canvas: HTMLCanvasElement, aSecond: number) {
  const kept: { at: number; picture: Promise<Blob | null> }[] = []
  let last = -Infinity,
    first: number | undefined,
    tooLong = false
  const stop = painted((at) => {
    if (tooLong || at - last < 1_000 / aSecond - 8) return
    first ??= at
    last = at
    tooLong = at - first > MISSED_AT_MOST_MS
    if (tooLong) kept.length = 0
    else
      kept.push({
        at,
        picture: new Promise((done) => {
          canvas.toBlob(done, 'image/jpeg', HELD_QUALITY)
        }),
      })
  })
  return { next: () => kept.shift(), stop, isAll: () => !tooLong }
}

const lookOnce = (worker: Worker, picture: ImageBitmap) =>
  new Promise<Extract<Answer, { now: 'hands' }>>((resolve) => {
    const heard = ({ data }: MessageEvent<Answer>) => {
      if (data.now === 'hands') {
        worker.removeEventListener('message', heard)
        resolve(data)
      }
    }
    worker.addEventListener('message', heard)
    worker.postMessage({ picture, find: 'hands' } satisfies Order, [picture])
  })
