// The page's side of the hand finder. Signing never waits for it: without it, you say yourself when you've finished.
import type { Answer, Order, SeenFace } from './hands.worker.ts'
import { FACES_A_SECOND, HANDS_A_SECOND } from './numbers.ts'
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
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => (data.now === 'broken' ? giveUp(data.why) : resolve(true)), { once: true })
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
}

/** Looks a second. It may be changed while it's looking. */
export type Often = { hands: number; faces: number }

/** Looks at the picture until it's told to stop. A look that isn't answered yet is never asked for twice. */
export function lookAt(picture: Pick<Picture, 'all' | 'painted'> & { canvas: Picture['canvas'] | Picture['all'] }, { hands, faces, looking, blind }: Sees, often: Often = { hands: HANDS_A_SECOND, faces: FACES_A_SECOND }) {
  let over = false, stop: (() => void) | undefined
  void getHandFinder().then((ready) => {
    if (over) return
    if (!ready || !finder) return blind?.()
    looking?.()
    const { worker } = finder
    const last = { hands: -Infinity, faces: -Infinity }, asked = { hands: false, faces: false }
    const ask = async (find: 'hands' | 'faces', from: CanvasImageSource & ImageBitmapSource) => {
      const now = performance.now()
      if (asked[find] || now - last[find] < 1_000 / often[find] - 8) return
      last[find] = now
      asked[find] = true
      const seen = await createImageBitmap(from).catch(() => undefined)
      if (!seen || over) { seen?.close(); asked[find] = false; return }
      worker.postMessage({ picture: seen, find } satisfies Order, [seen])
    }
    const heard = ({ data }: MessageEvent<Answer>) => {
      if (data.now === 'hands') { asked.hands = false; hands?.({ at: last.hands, hands: data.hands, dark: data.dark }) }
      if (data.now === 'faces') { asked.faces = false; faces?.(data.faces) }
    }
    worker.addEventListener('message', heard)
    const unhear = picture.painted(() => { if (hands) void ask('hands', picture.canvas); if (faces) void ask('faces', picture.all) })
    stop = () => { worker.removeEventListener('message', heard); unhear() }
  })
  return () => { over = true; stop?.() }
}
