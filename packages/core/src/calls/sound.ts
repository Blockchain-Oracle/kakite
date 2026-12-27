// Where a call's sound comes from. Whatever the source, the rest only sees one track and how loud it is.
import { EXAMPLE_CALL, type SoundFrom } from '../constants/calls'

export type SoundTrouble =
  | 'refused'
  /** They shared a tab or a screen, but not its sound. */
  | 'no-sound-shared'
  | 'no-microphone'
  /** This browser has no way to share a tab's sound. */
  | 'cannot-share'
  /** Nobody talked for so long that it stopped by itself. */
  | 'went-quiet'
  | 'failed'

export class SoundError extends Error {
  constructor(readonly trouble: SoundTrouble, options?: ErrorOptions) {
    super(trouble, options)
  }
}

export type Sound = {
  track: MediaStreamTrack
  /** 0 is silence, 1 is somebody talking loudly. Undefined when there is nothing at all, not even a hiss. */
  level: () => number | undefined
  /** Resolves when the source goes away: they stopped sharing, or pulled out the microphone. */
  ended: Promise<void>
  /** Our example can be heard too, if they want, and goes on once it has its answer. */
  example?: { hear: (isOn: boolean) => void; goOn: () => void }
  close: () => void
}

/** A Mac's own sound, handed over by the app as a track. */
export type MacSound = () => Promise<{ track: MediaStreamTrack; close: () => void }>

const QUIETEST_DB = -62
const LOUDEST_DB = -16
const NOTHING_AT_ALL = 1e-5

export const canShareSound = () => typeof navigator !== 'undefined' && 'mediaDevices' in navigator && 'getDisplayMedia' in navigator.mediaDevices && 'chrome' in globalThis && !/Mobi|Android/i.test(navigator.userAgent)

const why = (error: unknown): SoundTrouble => {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'refused'
  return name === 'NotFoundError' || name === 'NotReadableError' ? 'no-microphone' : 'failed'
}

function meter(context: AudioContext, track: MediaStreamTrack) {
  const analyser = new AnalyserNode(context, { fftSize: 1024, smoothingTimeConstant: 0 })
  context.createMediaStreamSource(new MediaStream([track])).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  return () => {
    analyser.getFloatTimeDomainData(samples)
    let sum = 0
    for (const sample of samples) sum += sample * sample
    const loudness = Math.sqrt(sum / samples.length)
    if (loudness < NOTHING_AT_ALL) return undefined
    return Math.min(1, Math.max(0, (20 * Math.log10(loudness) - QUIETEST_DB) / (LOUDEST_DB - QUIETEST_DB)))
  }
}

/** A Mac hands over a track that's over already when it isn't allowed to listen, and then nothing tells us any more. */
const endOf = (track: MediaStreamTrack) =>
  new Promise<void>((resolve) => {
    if (track.readyState === 'ended') return resolve()
    track.addEventListener('ended', () => resolve(), { once: true })
  })

/** The sound of a tab, or of everything this computer plays. Never what we say ourselves. */
export async function shownSound(more: Record<string, unknown> = {}): Promise<MediaStreamTrack> {
  const audio: MediaTrackConstraints & Record<string, unknown> = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true }
  // Sound can't be had without a picture. We never look at it, so the smallest will do.
  const wanted: DisplayMediaStreamOptions & Record<string, unknown> = { video: { width: 160, height: 90, frameRate: 1 }, audio, ...more }
  const stream = await navigator.mediaDevices.getDisplayMedia(wanted).catch((cause: unknown) => {
    throw new SoundError(why(cause), { cause })
  })
  const [track] = stream.getAudioTracks()
  // The picture isn't wanted, but in some browsers stopping it ends the sound as well. So it's only switched off.
  for (const picture of stream.getVideoTracks()) picture.enabled = false
  if (track) return track
  for (const picture of stream.getVideoTracks()) picture.stop()
  throw new SoundError('no-sound-shared')
}

function share() {
  if (!canShareSound()) throw new SoundError('cannot-share')
  return shownSound({ systemAudio: 'include', selfBrowserSurface: 'exclude', surfaceSwitching: 'include' })
}

async function microphone(deviceId?: string): Promise<MediaStreamTrack> {
  const stream = await navigator.mediaDevices
    // Removing echo would remove the very voice we want, when it comes out of this computer's own speakers.
    .getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1, ...(deviceId && { deviceId: { ideal: deviceId } }) } })
    .catch((cause: unknown) => {
      throw new SoundError(why(cause), { cause })
    })
  const [track] = stream.getAudioTracks()
  if (!track) throw new SoundError('no-microphone')
  return track
}

async function example(context: AudioContext) {
  const play = async (address: string) => new AudioBufferSourceNode(context, { buffer: await context.decodeAudioData(await (await fetch(address)).arrayBuffer()) })
  const [asks, thanks] = await Promise.all([play(EXAMPLE_CALL.asks), play(EXAMPLE_CALL.thanks)])
  const out = context.createMediaStreamDestination()
  const aloud = new GainNode(context, { gain: 0 })
  aloud.connect(context.destination)
  for (const part of [asks, thanks]) {
    part.connect(out)
    part.connect(aloud)
  }
  const [track] = out.stream.getAudioTracks()
  if (!track) throw new SoundError('failed')
  let isAnswered = false
  return {
    track,
    begin: () => asks.start(),
    ended: new Promise<void>((resolve) => thanks.addEventListener('ended', () => resolve())),
    example: {
      hear: (isOn: boolean) => void (aloud.gain.value = isOn ? 1 : 0),
      goOn: () => {
        if (isAnswered) return
        isAnswered = true
        // They may answer before the question is finished. Nobody talks over it.
        thanks.start()
        asks.stop()
      },
    },
  }
}

/** Has to be called in the press itself: browsers only ask for sound right after one. */
export async function openSound(from: SoundFrom, { deviceId, mac }: { deviceId?: string; mac?: MacSound } = {}): Promise<Sound & { begin: () => void }> {
  const context = new AudioContext()
  try {
    if (from === 'example') {
      const opened = await example(context)
      return {
        ...opened,
        level: meter(context, opened.track),
        close: () => {
          opened.track.stop()
          void context.close()
        },
      }
    }
    if (from === 'mac' && !mac) throw new SoundError('failed')
    const { track, close } = from === 'mac' && mac ? await mac() : { track: from === 'share' ? await share() : await microphone(deviceId), close: () => {} }
    track.contentHint = 'speech'
    void context.resume()
    return {
      track,
      level: meter(context, track),
      ended: endOf(track),
      begin: () => {},
      close: () => {
        track.stop()
        close()
        void context.close()
      },
    }
  } catch (error) {
    void context.close()
    throw error instanceof SoundError ? error : new SoundError('failed', { cause: error })
  }
}
