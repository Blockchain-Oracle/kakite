// A camera with somebody in front of it who's always there, and a microphone where nobody says anything. The real ones are never asked.
import type { CameraIs } from './facts.ts'

const SIZE = { width: 1280, height: 720 },
  PICTURES_A_SECOND = 25,
  ROOM = '/first/room.jpg',
  THEM = '/first/here1.webm'
const WRONG: Partial<Record<CameraIs, string>> = {
  taken: 'NotReadableError',
  refused: 'NotAllowedError',
  none: 'NotFoundError',
}

function film(is: CameraIs) {
  const canvas = Object.assign(document.createElement('canvas'), SIZE),
    pen = canvas.getContext('2d')!
  const room = Object.assign(new Image(), { src: ROOM }),
    them = Object.assign(document.createElement('video'), { src: THEM, muted: true, loop: true })
  void them.play().catch(() => {})
  const draw = () => {
    pen.fillStyle = '#000'
    pen.fillRect(0, 0, SIZE.width, SIZE.height)
    if (is !== 'covered') {
      if (room.complete && room.naturalWidth) pen.drawImage(room, 0, 0, SIZE.width, SIZE.height)
      const high = SIZE.height * 0.96,
        wide = (high * (them.videoWidth || 1)) / (them.videoHeight || 1)
      if (them.readyState > 1) pen.drawImage(them, (SIZE.width - wide) / 2, SIZE.height - high, wide, high)
    }
    if (is === 'dark') {
      pen.fillStyle = 'rgb(0 0 0 / 0.88)'
      pen.fillRect(0, 0, SIZE.width, SIZE.height)
    }
  }
  draw()
  const beat = setInterval(draw, 1000 / PICTURES_A_SECOND),
    stream = canvas.captureStream(PICTURES_A_SECOND),
    [track] = stream.getVideoTracks()
  const stop = track!.stop.bind(track)
  track!.stop = () => {
    clearInterval(beat)
    stop()
  }
  return stream
}
const silence = () => new AudioContext().createMediaStreamDestination().stream

export function pretendCamera(is: CameraIs) {
  const devices = navigator.mediaDevices
  devices.getUserMedia = async (wanted) => {
    if (!wanted?.video) return silence()
    if (WRONG[is]) throw new DOMException('Pretended', WRONG[is])
    return film(is)
  }
  devices.enumerateDevices = async () =>
    [
      { kind: 'videoinput', deviceId: 'camera', groupId: '', label: 'Camera' },
      { kind: 'audioinput', deviceId: 'microphone', groupId: '', label: 'Microphone' },
    ].map((one) => ({ ...one, toJSON: () => one }) as MediaDeviceInfo)
  /** The browser's own hearing. It never hears anything here, and it never opens a real microphone. */
  class NobodyTalks extends EventTarget {
    start() {
      setTimeout(() => this.dispatchEvent(new Event('start')))
    }
    abort() {
      setTimeout(() => this.dispatchEvent(new Event('end')))
    }
    stop = this.abort
  }
  Object.assign(window, { SpeechRecognition: NobodyTalks, webkitSpeechRecognition: NobodyTalks })
}
