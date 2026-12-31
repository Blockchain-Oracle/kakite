// Everything you sign is also filmed, on your own device, from the first picture. So whatever happens to the line, nothing is lost.
import { Fault } from '../faults.ts'
import { FILM_AFTER_S, FILM_BEFORE_S, FILM_BITS_A_SECOND, WHOLE_PICTURE_EVERY_MS } from './numbers.ts'

const TYPES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp8',
  'video/webm',
]

/** Fetched ahead, because it's wanted at the very moment somebody waits for their words. */
const cutter = () =>
  import('mediabunny').catch(() => {
    throw new Fault('no-internet')
  })

export type Film = ReturnType<typeof startFilm>
/** Something to be read. Read twice under the same name, it's one reading, and counted once.
 *  `inside` means it's still a part of a longer film, from one second to another. Keeping it that way needs nothing, so it can't go wrong. */
export type Clip = { id: string; film: Blob; seconds: number; inside?: { from: number; to: number } }

export function startFilm(picture: MediaStreamTrack) {
  const type = TYPES.find((one) => MediaRecorder.isTypeSupported(one))
  if (!type) throw new Fault('cant-film')
  void cutter().catch(() => {}) // Asked for again when it's sent.
  const pieces: Blob[] = []
  // Without the last one, an MP4 comes in one piece at the very end, and a crash loses all of it.
  const recorder = new MediaRecorder(new MediaStream([picture]), {
    mimeType: type,
    videoBitsPerSecond: FILM_BITS_A_SECOND,
    videoKeyFrameIntervalDuration: WHOLE_PICTURE_EVERY_MS,
  } as MediaRecorderOptions)
  recorder.addEventListener('dataavailable', ({ data }) => {
    if (data.size) pieces.push(data)
  })
  const over = new Promise<void>((done) => {
    recorder.addEventListener('stop', () => done(), { once: true })
  })
  let startedAt = performance.now()
  recorder.addEventListener(
    'start',
    () => {
      startedAt = performance.now()
    },
    { once: true },
  )
  recorder.start(WHOLE_PICTURE_EVERY_MS)
  const at = (when: number) => Math.max(0, (when - startedAt) / 1_000)

  return {
    stop() {
      if (recorder.state !== 'inactive') recorder.stop()
    },
    /** From one moment to another, as `performance.now()` counts them. Only once it's stopped. */
    async clip(from: number, to: number): Promise<Clip> {
      await over
      const film = new Blob(pieces, { type: type.split(';')[0]! })
      if (!film.size) throw new Fault('film-unreadable')
      const inside = { from: Math.max(0, at(from) - FILM_BEFORE_S), to: at(to) + FILM_AFTER_S }
      return { id: crypto.randomUUID(), film, seconds: inside.to - inside.from, inside }
    },
  }
}

/** Cut at a whole picture. Anywhere else the film would start before zero, and Sign-Speak refuses that, or reads it wrong. */
export async function cutOut(clip: Clip): Promise<Clip> {
  if (!clip.inside) return clip
  const {
    id,
    film: whole,
    inside: { from, to },
  } = clip
  const {
    ALL_FORMATS,
    BlobSource,
    BufferTarget,
    Conversion,
    EncodedPacketSink,
    Input,
    Mp4OutputFormat,
    Output,
    WebMOutputFormat,
  } = await cutter()
  const input = new Input({ source: new BlobSource(whole), formats: ALL_FORMATS })
  const track = await input.getPrimaryVideoTrack()
  if (!track) throw new Fault('film-unreadable')
  const start = (await new EncodedPacketSink(track).getKeyPacket(from))?.timestamp ?? 0
  const target = new BufferTarget()
  const output = new Output({
    format: whole.type === 'video/webm' ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target,
  })
  await (
    await Conversion.init({ input, output, trim: { start: Math.max(0, start), end: Math.max(to, start + 1) } })
  ).execute()
  if (!target.buffer) throw new Fault('film-unreadable')
  const film = new Blob([target.buffer], { type: whole.type })
  return {
    id,
    film,
    seconds: await new Input({ source: new BlobSource(film), formats: ALL_FORMATS }).computeDuration(),
  }
}
