// Records every turn from the first camera frame, so a failed live call never loses what was signed.
import { RECORDING_BITS_PER_SECOND, RECORDING_LEAD_S, RECORDING_PIECE_MS } from '../constants/signing'
import { SigningError } from './contract'

const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8']

export const recordingType = () => TYPES.find((type) => MediaRecorder.isTypeSupported(type))

/** What packs a recording. Fetched ahead, because it's wanted at the very moment they finish and wait for their words. */
export const fetchPacker = () => import('mediabunny').then(() => {}, () => {}) // Asked for again when it's used.

export function startRecording(camera: MediaStreamTrack, videoBitsPerSecond: number = RECORDING_BITS_PER_SECOND) {
  const mimeType = recordingType()
  if (!mimeType) throw new SigningError('bad-video')
  void fetchPacker()
  const pieces: Blob[] = []
  const recorder = new MediaRecorder(new MediaStream([camera]), {
    mimeType,
    videoBitsPerSecond,
    // Without this, MP4 arrives in one piece at the end and a crash loses it all.
    videoKeyFrameIntervalDuration: RECORDING_PIECE_MS,
  } as MediaRecorderOptions)
  recorder.addEventListener('dataavailable', ({ data }) => {
    if (data.size > 0) pieces.push(data)
  })
  const finished = new Promise<Blob>((resolve) => {
    recorder.addEventListener('stop', () => resolve(new Blob(pieces, { type: mimeType.split(';')[0] })), {
      once: true,
    })
  })
  let startedAt = 0
  let from = 0
  recorder.addEventListener('start', () => (startedAt = performance.now()), { once: true })
  recorder.start(RECORDING_PIECE_MS)

  return {
    /** Signing starts here. The wait before it is cut off, so nobody pays to have it read. */
    markStart: () => {
      from = startedAt ? Math.max(0, (performance.now() - startedAt) / 1_000 - RECORDING_LEAD_S) : 0
    },
    stop: async () => {
      if (recorder.state !== 'inactive') recorder.stop()
      const recorded = await finished
      if (recorded.size === 0) return undefined
      return cleanCopy(recorded, from).catch(() => recorded) // Better the whole film than none.
    },
  }
}

/** Saved in pieces, a file lacks its length, and Sign-Speak has refused those. A copy puts it back. */
export async function cleanCopy(recorded: Blob, start = 0): Promise<Blob> {
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, EncodedPacketSink, Input, Mp4OutputFormat, Output } =
    await import('mediabunny')
  const target = new BufferTarget()
  const input = new Input({ source: new BlobSource(recorded), formats: ALL_FORMATS })
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  // Cut at a whole picture. Cut anywhere else, the file starts before zero, and Sign-Speak refuses it or misreads it.
  const track = start > 0 ? await input.getPrimaryVideoTrack() : null
  const from = track && (await new EncodedPacketSink(track).getKeyPacket(start))?.timestamp
  const conversion = await Conversion.init({ input, output, ...(from && from > 0 && { trim: { start: from } }) })
  await conversion.execute()
  if (!target.buffer) throw new SigningError('bad-video')
  return new Blob([target.buffer], { type: 'video/mp4' })
}
