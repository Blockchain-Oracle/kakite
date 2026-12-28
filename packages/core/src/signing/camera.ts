// The camera, and only the camera. It's on from here until `close`, so its light always means what it says.
import { Fault, type FaultCode } from '../faults.ts'
import { CAMERA } from './numbers.ts'

export type Camera = { track: MediaStreamTrack; id: string | undefined; name: string; close: () => void }

const NAMES: Record<string, FaultCode> = { NotAllowedError: 'camera-off', SecurityError: 'camera-off', NotReadableError: 'camera-taken', AbortError: 'camera-taken' }
const whatWentWrong = (error: unknown) => new Fault((error instanceof DOMException && NAMES[error.name]) || 'camera-none', error)

/** An old browser, or a page that isn't on a secure address. */
export const canFilm = () => isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia) && ['MediaRecorder', 'RTCPeerConnection'].every((need) => need in globalThis)

/** What the browser will do when we ask. Not every one will say. */
export async function cameraAllowed(): Promise<PermissionState | undefined> {
  try { return (await navigator.permissions.query({ name: 'camera' as PermissionName })).state } catch { return undefined }
}

/** `id` is the camera they picked. If it's gone, any other will do. */
export async function openCamera(id?: string, { width, height, fps }: { width: number; height: number; fps: number } = CAMERA): Promise<Camera> {
  if (!canFilm()) throw new Fault('cant-film')
  const size = { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: fps, max: fps } }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...size, ...(id ? { deviceId: { ideal: id } } : { facingMode: 'user' }) } }).catch((error: unknown) => { throw whatWentWrong(error) })
  const [track] = stream.getVideoTracks()
  if (!track) throw new Fault('camera-none')
  return { track, id: track.getSettings().deviceId, name: track.label, close: () => track.stop() }
}

/** Their names are only told once a camera has been allowed. Some browsers put the maker's number behind them, which says nothing. */
export async function camerasHere() {
  const all = await navigator.mediaDevices.enumerateDevices().catch(() => [])
  return all.flatMap(({ kind, deviceId, label }) => (kind === 'videoinput' && deviceId ? { id: deviceId, name: label.replace(/ \([\da-f]{4}:[\da-f]{4}\)$/i, '') } : []))
}
