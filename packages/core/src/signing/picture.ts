// The picture that's sent, filmed and shown: always a shape Sign-Speak can read, whatever the camera gives, and only you in it.
import { Fault } from '../faults.ts'
import type { Cut, Frame, Size } from './cut.ts'
import { frameFor } from './cut.ts'
import { PICTURE } from './numbers.ts'
import { newSeen, type Seen } from './seen.ts'

/** As dark as the shape it's shown in. Nobody can be made out behind it. */
const HIDDEN = '#141617'
/** Sizes are rounded to whole dots on the way. */
const SAME_SHAPE = 0.05

export type Picture = {
  /** What Sign-Speak, the film and the person all get. */
  track: MediaStreamTrack
  size: Size
  camera: Size
  /** All of the camera's picture, for asking which of two people is you. It's never turned round. */
  all: HTMLVideoElement
  canvas: HTMLCanvasElement
  /** For showing it: you alone, and everybody the camera sees. */ you: Seen
  everybody: Seen
  cut: (cut: Cut) => void
  /** After every picture, with when it was. What comes back stops it. */
  painted: (then: (at: number) => void) => () => void
  close: () => void
}

/**
 * `turned` is for somebody who signs with their left hand. Sign-Speak reads right hands better, and has no setting for it, so their picture is turned round.
 * The film is turned with it, so one that people will watch has to be turned back.
 */
export async function openPicture(camera: MediaStreamTrack, { turned = false } = {}): Promise<Picture> {
  const all = document.createElement('video')
  all.muted = true
  all.playsInline = true
  all.srcObject = new MediaStream([camera])
  await all.play().catch((error: unknown) => {
    throw new Fault('camera-taken', error)
  })
  const from = { width: all.videoWidth, height: all.videoHeight }
  const size =
    from.height > from.width
      ? { width: PICTURE.short, height: PICTURE.long }
      : { width: PICTURE.long, height: PICTURE.short }
  const canvas = Object.assign(document.createElement('canvas'), size)
  const pen = canvas.getContext('2d', { alpha: false })
  // Nothing by itself: a canvas that looks the same as before would send no picture at all, and the first signs would be lost.
  const [track] = canvas.captureStream(0).getVideoTracks() as [CanvasCaptureMediaStreamTrack?]
  if (!pen || !track) throw new Fault('cant-film')
  // On the screen everybody sees themselves as in a mirror. This one is that already.
  if (turned) pen.setTransform(-1, 0, 0, 1, size.width, 0)
  const you = newSeen(canvas, { isTurned: turned, isTall: size.height > size.width }),
    everybody = newSeen(all)

  // A video that's taken off the page is paused by the browser, and with it everything here would stand still.
  const goOn = () => void all.play().catch(() => {})
  all.addEventListener('pause', goOn)
  const heard = new Set<(at: number) => void>()
  let cut: Cut = { ...frameFor(from, size), hide: [] },
    next = 0
  const paint = () => {
    const scale = size.width / cut.width,
      { x, y, width, height } = cutNow(all, from, size, cut)
    pen.drawImage(all, x, y, width, height, 0, 0, size.width, size.height)
    pen.fillStyle = HIDDEN
    for (const one of cut.hide) pen.fillRect(one.x * scale, 0, one.width * scale, size.height)
    track.requestFrame()
    you.again()
    everybody.again()
    const now = performance.now()
    for (const then of heard) then(now)
    next = all.requestVideoFrameCallback(paint)
  }
  next = all.requestVideoFrameCallback(paint)
  return {
    track,
    size,
    camera: from,
    all,
    canvas,
    you: you.seen,
    everybody: everybody.seen,
    cut: (to) => {
      cut = to
    },
    painted(then) {
      heard.add(then)
      return () => {
        heard.delete(then)
      }
    },
    close() {
      all.removeEventListener('pause', goOn)
      all.cancelVideoFrameCallback(next)
      track.stop()
      all.srcObject = null
    },
  }
}

/** A phone's picture gets smaller while the wifi is weak, and turns when the phone is turned. The cut was made for the picture it began with. */
function cutNow({ videoWidth: width, videoHeight: height }: HTMLVideoElement, from: Size, size: Size, cut: Cut): Frame {
  const by = width / from.width
  if (by === 1 && height === from.height) return cut
  if (Math.abs(height / from.height / by - 1) > SAME_SHAPE) return frameFor({ width, height }, size)
  return { x: cut.x * by, y: cut.y * by, width: cut.width * by, height: cut.height * by }
}
