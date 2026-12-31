// The camera, and only the camera. It's on from here until `close`, so its light always means what it says.
import { Fault, type FaultCode } from '../faults.ts'
import { CAMERA } from './numbers.ts'

export type Camera = {
  track: MediaStreamTrack
  id: string | undefined
  name: string
  close: () => void
  /** Calls once, when it goes away by itself: unplugged, taken by another app, or a phone that fell asleep. What comes back stops the waiting. */
  gone: (then: () => void) => () => void
  /** Not the one they picked. That one isn't there. */
  instead?: boolean
}

/** Local practice prevents any camera request, including from another open window. */
export const LOCAL_PRACTICE = 'kakite-local-practice'
let localOnly = false
export function setLocalPractice(on: boolean) {
  localOnly = on
  try {
    if (on) localStorage.setItem(LOCAL_PRACTICE, 'yes')
    else localStorage.removeItem(LOCAL_PRACTICE)
  } catch {
    /* Keep it in this process. */
  }
}
export function inLocalPractice() {
  try {
    return localStorage.getItem(LOCAL_PRACTICE) === 'yes' || localOnly
  } catch {
    return localOnly
  }
}
if (typeof window !== 'undefined')
  window.addEventListener('storage', (event) => {
    if (event.key === LOCAL_PRACTICE || event.key === null) localOnly = event.newValue === 'yes'
  })

/** A paired phone is outside the browser’s own list. */
export const PHONE_CAMERA = 'phone'
let phone: (() => Promise<Camera>) | undefined
export const bringCamera = (see: (() => Promise<Camera>) | undefined) => {
  phone = see
}

const NAMES: Record<string, FaultCode> = {
  NotAllowedError: 'camera-off',
  SecurityError: 'camera-off',
  NotReadableError: 'camera-taken',
  AbortError: 'camera-taken',
}
const whatWentWrong = (error: unknown) =>
  new Fault((error instanceof DOMException && NAMES[error.name]) || 'camera-none', error)

/** An old browser, or a page that isn't on a secure address. */
export const canFilm = () =>
  isSecureContext &&
  Boolean(navigator.mediaDevices?.getUserMedia) &&
  ['MediaRecorder', 'RTCPeerConnection'].every((need) => need in globalThis)

/** What the browser will do when we ask. Not every one will say. */
export async function cameraAllowed(): Promise<PermissionState | undefined> {
  try {
    return (await navigator.permissions.query({ name: 'camera' as PermissionName })).state
  } catch {
    return undefined
  }
}

type Size = { width: number; height: number; fps: number }

// The native shell can lock while a permission request or phone handoff
// is outstanding. Waking never gives that request a fresh lease.
const open = new Set<Camera>()
let suspended = false,
  revision = 0,
  report: ((on: boolean) => void) | undefined
export function observeCameras(changed: (on: boolean) => void) {
  report = changed
}
export function suspendCameras(paused: boolean) {
  suspended = paused
  if (!paused) return
  revision++
  for (const camera of open) {
    camera.close()
    camera.track.dispatchEvent(new Event('ended'))
  }
}
function managed(camera: Camera, when: number): Camera {
  if (suspended || when !== revision || inLocalPractice()) {
    camera.close()
    throw new Fault('camera-off')
  }
  const active: Camera = {
    ...camera,
    close() {
      if (!open.delete(active)) return
      camera.close()
      if (!open.size) report?.(false)
    },
  }
  open.add(active)
  if (open.size === 1) report?.(true)
  return active
}

/** `id` is the camera they picked. If it's gone, any other will do. */
export async function openCamera(id?: string, size?: Size): Promise<Camera> {
  const when = revision
  if (suspended || inLocalPractice()) throw new Fault('camera-off')
  if (id !== PHONE_CAMERA) return openHere(id, size)
  try {
    if (!phone) throw new Fault('phone-away')
    return managed(await phone(), when)
  } catch (away) {
    if (suspended || when !== revision) throw new Fault('camera-off')
    const here = await openHere(undefined, size).catch((error: unknown) => {
      throw error instanceof Fault && error.code === 'camera-none' ? away : error
    })
    return { ...here, instead: true }
  }
}

/** A camera of this very device. */
export async function openHere(id?: string, { width, height, fps }: Size = CAMERA): Promise<Camera> {
  const when = revision
  if (suspended || inLocalPractice()) throw new Fault('camera-off')
  if (!canFilm()) throw new Fault('cant-film')
  const size = { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: fps, max: fps } }
  const stream = await navigator.mediaDevices
    .getUserMedia({ audio: false, video: { ...size, ...(id ? { deviceId: { ideal: id } } : { facingMode: 'user' }) } })
    .catch((error: unknown) => {
      throw whatWentWrong(error)
    })
  if (inLocalPractice()) {
    stream.getTracks().forEach((track) => track.stop())
    throw new Fault('camera-off')
  }
  const [track] = stream.getVideoTracks()
  if (!track) throw new Fault('camera-none')
  return managed(
    {
      track,
      id: track.getSettings().deviceId,
      name: track.label,
      close: () => track.stop(),
      gone(then) {
        track.addEventListener('ended', then, { once: true })
        return () => track.removeEventListener('ended', then)
      },
    },
    when,
  )
}

/** Their names are only told once a camera has been allowed. Some browsers put the maker's number behind them, which says nothing. */
export async function camerasHere() {
  const all = await navigator.mediaDevices.enumerateDevices().catch(() => [])
  return all.flatMap(({ kind, deviceId, label }) =>
    kind === 'videoinput' && deviceId ? { id: deviceId, name: label.replace(/ \([\da-f]{4}:[\da-f]{4}\)$/i, '') } : [],
  )
}
