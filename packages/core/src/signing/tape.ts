// What the signer signs, kept on this device for as long as it's open, one sentence at a time. Everything anybody sees is played from here,
// also live. So it can wait, go back and be slower, which a live picture can't.
import { Fault } from '../faults.ts'
import { SIGNER } from './numbers.ts'

type Kept = { /** In ms from the start of the strip. */ at: number; chunk: EncodedVideoChunk }
/** One sentence of it. */
export type Strip = {
  config?: VideoDecoderConfig
  pictures: Kept[]
  /** Where the first sign is. Before it they only stand there, and until it's known they still do. */ startsAt?: number
  isWhole: boolean
}
const newStrip = (): Strip => ({ pictures: [], isWhole: false })

/** VP8 writes its first picture after 25 ms. A Mac's H.264 takes 2.4 seconds for that, and nothing can be seen meanwhile. Safari only takes H.264 the plain way. */
const FORMATS: Pick<VideoEncoderConfig, 'codec' | 'avc' | 'hardwareAcceleration'>[] = [
  { codec: 'vp8', hardwareAcceleration: 'prefer-software' },
  { codec: 'vp8' },
  { codec: 'avc1.42E01F', avc: { format: 'annexb' } },
]
const MICROS = 1_000
/** Counts in 90,000 a second, and begins again at 0 when it's full. */
const STAMPS_A_MS = 90,
  FULL = 2 ** 32

async function writes(size: { width: number; height: number }): Promise<VideoEncoderConfig> {
  if (!('VideoEncoder' in globalThis) || !('VideoDecoder' in globalThis)) throw new Fault('cant-show-signer')
  for (const format of FORMATS) {
    const wanted: VideoEncoderConfig = {
      ...format,
      ...size,
      bitrate: SIGNER.bitsASecond,
      framerate: SIGNER.fps,
      latencyMode: 'realtime',
    }
    const { supported } = await VideoEncoder.isConfigSupported(wanted).catch(() => ({ supported: false }))
    if (supported) return wanted
  }
  throw new Fault('cant-show-signer')
}

export type Tape = Awaited<ReturnType<typeof openTape>>
/** Puts a live picture on strips. */
export async function openTape(video: HTMLVideoElement, broke: () => void) {
  const sizeNow = () => ({ width: video.videoWidth & ~1, height: video.videoHeight & ~1 })
  let size = sizeNow(),
    config = await writes(size)

  /** `clock` goes by what stands on the pictures and not by when they come: a busy Sign-Speak makes them slower than anybody signs. `from` is its first one. */
  let strip: Strip | undefined,
    clock = 0,
    stamp: number | undefined,
    cameAt: number | undefined,
    from: number | undefined,
    lastKey = -Infinity,
    about: VideoDecoderConfig | undefined,
    isOver = false,
    call = 0
  /** Where each picture belongs that's being written. One can be left out, so they aren't counted. */
  const places = new Map<number, { strip: Strip; at: number }>()
  const encoder = new VideoEncoder({
    output: (chunk, { decoderConfig } = {}) => {
      about = decoderConfig ?? about
      const place = places.get(chunk.timestamp)
      places.delete(chunk.timestamp)
      // One that comes after the sentence is over: whoever plays it was told already that there's no more.
      if (!place || !about || place.strip.isWhole) return
      place.strip.config ??= about
      place.strip.pictures.push({ at: place.at, chunk })
    },
    error: () => {
      if (!isOver) broke()
    },
  })
  encoder.configure(config)

  /** The last ones, to see how quickly they come. */
  const lately: { now: number; clock: number }[] = []
  const look = (now: number, { rtpTimestamp }: VideoFrameCallbackMetadata) => {
    if (isOver) return
    call = video.requestVideoFrameCallback(look)
    clock +=
      rtpTimestamp === undefined || stamp === undefined
        ? now - (cameAt ?? now)
        : ((rtpTimestamp - stamp + FULL) % FULL) / STAMPS_A_MS
    stamp = rtpTimestamp
    cameAt = now
    lately.push({ now, clock })
    if (now - lately[0]!.now > SIGNER.pacedOverMs) lately.shift()
    // A slow device leaves pictures out, and stays in time.
    if (!strip || encoder.state !== 'configured' || encoder.encodeQueueSize > SIGNER.mostWaiting) return
    from ??= clock
    const at = clock - from,
      timestamp = Math.round(clock * MICROS),
      keyFrame = at - lastKey >= SIGNER.wholePictureEveryMs || lastKey < 0
    if (keyFrame) lastKey = at
    places.set(timestamp, { strip, at })
    const picture = new VideoFrame(video, { timestamp })
    encoder.encode(picture, { keyFrame })
    picture.close()
  }
  call = video.requestVideoFrameCallback(look)

  return {
    /** From now on it's this one. How far it is: `at`. */
    begin() {
      const now = sizeNow()
      // It starts small on weak internet, and grows.
      if (now.width && (now.width !== size.width || now.height !== size.height)) {
        size = now
        config = { ...config, ...size }
        encoder.configure(config)
      }
      from = undefined
      lastKey = -Infinity
      return (strip = newStrip())
    },
    get at() {
      return from === undefined ? 0 : clock - from
    },
    /** How much signing comes in a second, 1 when it keeps up. */
    get pace() {
      const [first] = lately,
        last = lately.at(-1)
      return first && last && last.now - first.now > SIGNER.pacedOverMs / 2
        ? (last.clock - first.clock) / (last.now - first.now)
        : 1
    },
    /** Nobody signs now, so nothing is kept. */
    rest() {
      strip = undefined
    },
    close() {
      if (isOver) return
      isOver = true
      video.cancelVideoFrameCallback(call)
      if (encoder.state !== 'closed') encoder.close()
    },
  }
}

/** What opens a film. Fetched beforehand too, or a film that's here can't be shown without the internet. */
export const filmOpener = () =>
  import('mediabunny').catch(() => {
    throw new Fault('no-internet')
  })

/** A film of one sentence, as our server gives it: colour above and cut-out below, like the live one. */
export async function stripOf(film: Blob): Promise<Strip> {
  if (!('VideoDecoder' in globalThis)) throw new Fault('cant-show-signer')
  const { ALL_FORMATS, BlobSource, EncodedPacketSink, Input } = await filmOpener()
  const track = await new Input({ source: new BlobSource(film), formats: ALL_FORMATS }).getPrimaryVideoTrack(),
    config = await track?.getDecoderConfig()
  if (!track || !config) throw new Fault('sign-speak-down')
  if (!(await VideoDecoder.isConfigSupported(config)).supported) throw new Fault('cant-show-signer')
  const strip: Strip = { ...newStrip(), config, startsAt: 0, isWhole: true }
  for await (const packet of new EncodedPacketSink(track).packets())
    strip.pictures.push({ at: packet.timestamp * 1_000, chunk: packet.toEncodedVideoChunk() })
  return strip
}

export type Reel = ReturnType<typeof openReel>
/** Plays one strip from a moment in it. Whoever takes a picture closes it. */
export function openReel(strip: Strip, from: number, broke: () => void) {
  let next = Math.max(
      0,
      strip.pictures.findLastIndex(({ at, chunk }) => chunk.type === 'key' && at <= from),
    ),
    isOver = false,
    isFlushed = false
  const ready: VideoFrame[] = [],
    times: number[] = []
  const lets = () => {
    isOver = true
    for (const picture of ready.splice(0)) picture.close()
  }
  const decoder = new VideoDecoder({
    output: (picture) => {
      if (isOver) picture.close()
      else ready.push(picture)
    },
    error: () => {
      if (isOver) return
      lets()
      broke()
    },
  })
  decoder.configure({ ...strip.config!, optimizeForLatency: true })
  return {
    /** The one for this moment. Nothing, while the last one still holds. */
    at(moment: number) {
      while (
        next < strip.pictures.length &&
        decoder.state === 'configured' &&
        decoder.decodeQueueSize + ready.length < SIGNER.mostWaiting
      ) {
        const { at, chunk } = strip.pictures[next++]!
        times.push(at)
        decoder.decode(chunk)
      }
      // Some hold the last few back until they're told that there's no more.
      if (strip.isWhole && next === strip.pictures.length && !isFlushed) {
        isFlushed = true
        void decoder.flush().catch(() => {})
      }
      let due: VideoFrame | undefined
      while (ready.length && times[0]! <= moment) {
        due?.close()
        due = ready.shift()
        times.shift()
      }
      return due
    },
    close() {
      if (isOver) return
      lets()
      if (decoder.state !== 'closed') decoder.close()
    },
  }
}
