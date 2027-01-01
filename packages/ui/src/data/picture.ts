// A picture they give Kakite, where it can't look by itself: on the web, on a phone, and in its own window. It stays on this page, and goes along with a question about it.
import { INK_WIDE, inkOf, type Ink } from '@kakite/core/asking/ink'
import { LONGEST_SIDE, MOST_PICTURE } from '@kakite/core/asking/seeing'

export type Given = { picture: string; width: number; height: number; /** Where something stands on it. */ ink: Ink }

/** A photo is fine at the first one. A page full of colour may need the next. */
const HOW_GOOD = [0.9, 0.75, 0.55]

/** As big as it helps to read it, and never too big to send. */
function asGiven(from: CanvasImageSource, wide: number, high: number): Given {
  const scale = Math.min(1, LONGEST_SIDE / Math.max(wide, high)),
    width = Math.max(1, Math.round(wide * scale)),
    height = Math.max(1, Math.round(high * scale))
  const canvas = Object.assign(document.createElement('canvas'), { width, height }),
    pen = canvas.getContext('2d')!
  // A picture with holes in it would turn black.
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, width, height)
  pen.drawImage(from, 0, 0, width, height)
  const picture = HOW_GOOD.map((good) => () => canvas.toDataURL('image/jpeg', good)).reduce(
    (made, next) => (made && made.length <= MOST_PICTURE ? made : next()),
    '',
  )
  if (picture.length > MOST_PICTURE) throw new Error('too big')
  return { picture, width, height, ink: inkIn(canvas) }
}
function inkIn(from: HTMLCanvasElement) {
  const width = Math.min(INK_WIDE, from.width),
    scale = from.width / width,
    height = Math.max(1, Math.round(from.height / scale))
  const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', {
    willReadFrequently: true,
  })!
  pen.drawImage(from, 0, 0, width, height)
  return inkOf(pen.getImageData(0, 0, width, height).data, width, height, scale)
}

export async function fromFile(file: Blob): Promise<Given> {
  const it = await createImageBitmap(file)
  try {
    return asGiven(it, it.width, it.height)
  } finally {
    it.close()
  }
}

/** Phones can't show another app's window. Over other apps on a Mac, the key does it. */
export const canShowWindow = () =>
  'getDisplayMedia' in (navigator.mediaDevices ?? {}) && !matchMedia('(pointer: coarse)').matches

const FIRST_WITHIN_MS = 4_000
type Holds = new () => { setFocusBehavior?: (how: string) => void }
/** Where the browser can do it, the window they pick stays behind this one. */
function stayHere() {
  const { CaptureController: Holds } = window as { CaptureController?: Holds }
  if (!Holds) return {}
  const controller = new Holds()
  try {
    controller.setFocusBehavior?.('no-focus-change')
  } catch {
    return {}
  }
  return { controller }
}
/** They pick a window, one picture is taken of it, and that's the end of it. Nothing when they closed it again. */
export async function fromWindow(): Promise<Given | undefined> {
  // Newer than the types: this very page isn't on the list, and the window they picked doesn't jump to the front.
  const wants: DisplayMediaStreamOptions & {
    selfBrowserSurface: string
    surfaceSwitching: string
    controller?: object
  } = { video: true, audio: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'exclude', ...stayHere() }
  const stream = await navigator.mediaDevices.getDisplayMedia(wants).catch((error: Error) => {
    if (error.name === 'NotAllowedError' || error.name === 'AbortError') return undefined
    throw error
  })
  if (!stream) return undefined
  try {
    const film = Object.assign(document.createElement('video'), { srcObject: stream, muted: true, playsInline: true })
    await film.play()
    // A window that's put away sends nothing, and then it would be watched for ever.
    await new Promise((come, never) => {
      film.requestVideoFrameCallback(come)
      setTimeout(never, FIRST_WITHIN_MS, new Error('no picture'))
      stream.getTracks().forEach((track) => {
        track.addEventListener('ended', () => never(new Error('taken back')))
      })
    })
    return asGiven(film, film.videoWidth, film.videoHeight)
  } finally {
    stream.getTracks().forEach((track) => track.stop())
  }
}

/** The picture among what they pasted or dropped. */
/** A voice message or a video, dropped or pasted. */
export const hasSound = ({ type }: File) => /^(?:audio|video)\//.test(type)
export const soundIn = (from: DataTransfer | null) => [...(from?.files ?? [])].find(hasSound)
export const pictureIn = (from: DataTransfer | null) =>
  [...(from?.files ?? [])].find(({ type }) => type.startsWith('image/'))
