// A picture they give Kakite, where it can't look by itself: on the web, on a phone, and in its own window. It stays on this page, and goes along with a question about it.
import { LONGEST_SIDE, MOST_PICTURE } from '@kakite/core/seeing'

export type Given = { picture: string; width: number; height: number }

/** A photo is fine at the first one. A page full of colour may need the next. */
const HOW_GOOD = [0.9, 0.75, 0.55]

/** As big as it helps to read it, and never too big to send. */
function asGiven(from: CanvasImageSource, wide: number, high: number): Given {
  const scale = Math.min(1, LONGEST_SIDE / Math.max(wide, high)), width = Math.max(1, Math.round(wide * scale)), height = Math.max(1, Math.round(high * scale))
  const canvas = Object.assign(document.createElement('canvas'), { width, height }), pen = canvas.getContext('2d')!
  // A picture with holes in it would turn black.
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, width, height)
  pen.drawImage(from, 0, 0, width, height)
  const picture = HOW_GOOD.map((good) => () => canvas.toDataURL('image/jpeg', good)).reduce((made, next) => (made && made.length <= MOST_PICTURE ? made : next()), '')
  if (picture.length > MOST_PICTURE) throw new Error('too big')
  return { picture, width, height }
}

export async function fromFile(file: Blob): Promise<Given> {
  const it = await createImageBitmap(file)
  try { return asGiven(it, it.width, it.height) } finally { it.close() }
}

/** Phones can't show another app's window. Over other apps on a Mac, the key does it. */
export const canShowWindow = () => 'getDisplayMedia' in (navigator.mediaDevices ?? {}) && !matchMedia('(pointer: coarse)').matches

/** They pick a window, one picture is taken of it, and that's the end of it. Nothing when they closed it again. */
export async function fromWindow(): Promise<Given | undefined> {
  // Newer than the types: this very page isn't on the list, and the window they picked doesn't jump to the front.
  const wants: DisplayMediaStreamOptions & { selfBrowserSurface: string; surfaceSwitching: string } = { video: true, audio: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'exclude' }
  const stream = await navigator.mediaDevices.getDisplayMedia(wants).catch((error: Error) => { if (error.name === 'NotAllowedError' || error.name === 'AbortError') return undefined; throw error })
  if (!stream) return undefined
  try {
    const film = Object.assign(document.createElement('video'), { srcObject: stream, muted: true, playsInline: true })
    await film.play()
    await new Promise((come) => { film.requestVideoFrameCallback(come) })
    return asGiven(film, film.videoWidth, film.videoHeight)
  } finally { stream.getTracks().forEach((track) => track.stop()) }
}

/** The picture among what they pasted or dropped. */
export const pictureIn = (from: DataTransfer | null) => [...(from?.files ?? [])].find(({ type }) => type.startsWith('image/'))
