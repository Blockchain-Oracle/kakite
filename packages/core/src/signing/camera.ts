// Where the picture comes from: the person's camera, or a sample clip played as if it were one.
import { CAMERA, LEFT_ON_MS, STILL_AFTER_MS, WAVE } from '../constants/signing'

export type CameraTrouble = 'camera-refused' | 'camera-none' | 'camera-busy' | 'camera-lost' | 'cannot-film'

export type Picture = {
  track: MediaStreamTrack
  /** A person expects a mirror. A clip of someone else is shown as filmed. */
  mirrored: boolean
  /** Resolves when a sample clip has played to its end. Never, for a camera. */
  ended: Promise<void>
  /** Starts a sample clip. A camera is already running. */
  begin: () => Promise<void>
  close: () => void
}

export class CameraError extends Error {
  constructor(readonly trouble: CameraTrouble, options?: ErrorOptions) {
    super(trouble, options)
  }
}

/** One of our own examples didn't come. Nothing is wrong with their camera. */
export class FilmLost extends Error {}

const troubleFor = (error: unknown): CameraTrouble => {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'camera-refused'
  if (name === 'NotReadableError' || name === 'AbortError') return 'camera-busy'
  return 'camera-none'
}

/** Allowed already, so nobody is about to be asked. */
export async function cameraIsAllowed() {
  try {
    return (await navigator.permissions.query({ name: 'camera' as PermissionName })).state === 'granted'
  } catch {
    return false // Not every browser will say.
  }
}

/** An old browser, or a page that isn't on a secure address. */
const canFilm = () => isSecureContext && ['MediaRecorder', 'RTCPeerConnection'].every((need) => need in globalThis)

/** A camera that's on already, left for whoever opens one next, so the picture never goes away between a wave and the signing. */
let left: { picture: Picture; deviceId?: string; timer: ReturnType<typeof setTimeout> } | undefined

export function leaveOn(picture: Picture, deviceId?: string) {
  left?.picture.close()
  clearTimeout(left?.timer)
  const timer = setTimeout(() => {
    left = undefined
    picture.close()
  }, LEFT_ON_MS)
  left = { picture, deviceId, timer }
}

async function takeLeft(deviceId?: string): Promise<Picture | undefined> {
  if (!left) return undefined
  const { picture, deviceId: from, timer } = left
  left = undefined
  clearTimeout(timer)
  const { track } = picture
  // It waited at half speed, which is too slow to read signing from.
  await track.applyConstraints({ width: { ideal: CAMERA.width }, height: { ideal: CAMERA.height }, frameRate: { ideal: CAMERA.frameRate, max: CAMERA.frameRate } }).catch(() => {})
  if (from === deviceId && track.readyState === 'live' && (track.getSettings().frameRate ?? 0) > WAVE.camera.frameRate) return picture
  picture.close()
  return undefined
}

export async function openCamera(deviceId?: string, size: { width: number; height: number; frameRate?: number } = CAMERA): Promise<Picture> {
  if (!canFilm()) throw new CameraError('cannot-film')
  const ready = size === CAMERA ? await takeLeft(deviceId) : undefined
  if (ready) return ready
  const stream = await navigator.mediaDevices
    .getUserMedia({
      audio: false,
      video: {
        width: { ideal: size.width },
        height: { ideal: size.height },
        frameRate: { ideal: size.frameRate ?? CAMERA.frameRate, max: size.frameRate ?? CAMERA.frameRate },
        ...(deviceId ? { deviceId: { ideal: deviceId } } : { facingMode: 'user' }),
      },
    })
    .catch((cause: unknown) => {
      throw new CameraError(troubleFor(cause), { cause })
    })
  const [track] = stream.getVideoTracks()
  if (!track) throw new CameraError('camera-none')
  return { track, mirrored: true, ended: new Promise(() => {}), begin: async () => {}, close: () => track.stop() }
}

/** Plays a clip onto a canvas at camera speed. Sent straight from the player, browsers shrink it to a quarter. */
export async function playClip(url: string): Promise<Picture> {
  // All of it first. A film that stops to load in the middle of a sign is read wrong, or not at all.
  const film = await fetch(url).then((answer) => (answer.ok ? answer.blob() : undefined), () => undefined)
  if (!film) throw new FilmLost()
  const address = URL.createObjectURL(film)
  const player = document.createElement('video')
  player.muted = true
  player.playsInline = true
  player.src = address
  await new Promise<void>((resolve, reject) => {
    player.addEventListener('loadeddata', () => resolve(), { once: true })
    player.addEventListener('error', () => reject(new FilmLost()), { once: true })
  })
  // A film that has never played draws as black, even when its first picture is loaded.
  await player.play().then(() => player.pause(), () => {})
  player.currentTime = 0
  const canvas = document.createElement('canvas')
  canvas.width = CAMERA.width
  canvas.height = CAMERA.height
  const context = canvas.getContext('2d')
  const scale = Math.max(canvas.width / player.videoWidth, canvas.height / player.videoHeight)
  const [width, height] = [player.videoWidth * scale, player.videoHeight * scale]
  let frame = 0
  let blink = false
  const draw = () => {
    context?.drawImage(player, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
    // A canvas sends nothing while its picture stays the same, and then the first signs are lost while the recorder wakes up.
    // One corner dot that changes keeps the frames coming, as a camera does.
    if (context) {
      blink = !blink
      context.fillStyle = blink ? '#000' : '#fff'
      context.fillRect(0, 0, 1, 1)
    }
    frame = requestAnimationFrame(draw)
  }
  draw()
  const [track] = canvas.captureStream(CAMERA.frameRate).getVideoTracks()
  if (!track) throw new CameraError('camera-none')
  return {
    track,
    mirrored: false,
    begin: () => player.play(),
    ended: new Promise((resolve) => {
      player.addEventListener('ended', () => setTimeout(resolve, STILL_AFTER_MS), { once: true })
    }),
    close: () => {
      cancelAnimationFrame(frame)
      player.pause()
      track.stop()
      URL.revokeObjectURL(address)
    },
  }
}
