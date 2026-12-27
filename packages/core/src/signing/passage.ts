// Reading from a video someone already has. It's opened and cut here, in the browser: only the passage they pick is ever sent.
import { faceFrame } from './framing'
import { LONGEST_TURN_MS, PASSAGE_SHORT_SIDE, READING_FPS, RECORDING_BITS_PER_SECOND } from '../constants/signing'
import { SigningError } from './contract'

/** From one moment to another, in seconds. */
export type Passage = { from: number; to: number }

export const LONGEST_PASSAGE_S = LONGEST_TURN_MS / 1_000
export const SHORTEST_PASSAGE_S = 1

export const openInput = async (file: Blob) => {
  const { ALL_FORMATS, BlobSource, Input } = await import('mediabunny')
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  const track = await input.getPrimaryVideoTrack().catch(() => null)
  if (!track || !(await track.canDecode())) {
    input.dispose()
    throw new SigningError('bad-video')
  }
  return { input, track }
}

export type Film = { seconds: number; wide: number; high: number }

/** How long it is and its shape. Fails for anything this browser can't open. */
export async function lookAtFilm(file: Blob): Promise<Film> {
  const { input, track } = await openInput(file)
  try {
    const [seconds, wide, high] = await Promise.all([track.computeDuration(), track.getDisplayWidth(), track.getDisplayHeight()])
    if (!(seconds > 0)) throw new SigningError('bad-video')
    return { seconds, wide, high }
  } finally {
    input.dispose()
  }
}

/** Draws small pictures from along the film, so people can see where their signing is. */
export async function drawStrip(file: Blob, canvases: HTMLCanvasElement[], signal: AbortSignal) {
  const { CanvasSink } = await import('mediabunny')
  const { input, track } = await openInput(file)
  try {
    const [first] = canvases
    if (!first) return
    const [start, seconds, width, height] = await Promise.all([track.getFirstTimestamp(), track.computeDuration(), track.getDisplayWidth(), track.getDisplayHeight()])
    const size = { width: first.width, height: first.height }
    const pictures = new CanvasSink(track, { ...size, crop: faceFrame({ width, height }, size), fit: 'fill', poolSize: 1 })
    const moments = canvases.map((_, i) => start + ((i + 0.5) / canvases.length) * (seconds - start))
    let at = 0
    for await (const picture of pictures.canvasesAtTimestamps(moments)) {
      if (signal.aborted) return
      if (picture) canvases[at]?.getContext('2d')?.drawImage(picture.canvas, 0, 0)
      at++
    }
  } finally {
    input.dispose()
  }
}

/** Drags one end. The other end follows when the passage would get too long or too short. */
export function movePassage({ from, to }: Passage, end: keyof Passage, at: number, seconds: number, longest = LONGEST_PASSAGE_S): Passage {
  const shortest = Math.min(SHORTEST_PASSAGE_S, seconds)
  if (end === 'from') {
    const start = Math.min(Math.max(0, at), seconds - shortest)
    return { from: start, to: Math.min(Math.max(to, start + shortest), start + longest) }
  }
  const stop = Math.max(Math.min(seconds, at), shortest)
  return { from: Math.max(Math.min(from, stop - shortest), stop - longest), to: stop }
}

/** A new, silent film of just this passage, without anything the original says about where or when it was made. */
export async function cutPassage(file: Blob, { from, to }: Passage, signal: AbortSignal): Promise<Blob> {
  const { BufferTarget, Conversion, Mp4OutputFormat, Output } = await import('mediabunny')
  const { input, track } = await openInput(file)
  try {
    const [wide, high, start] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight(), track.getFirstTimestamp()])
    const scale = Math.min(1, PASSAGE_SHORT_SIDE / Math.min(wide, high))
    const even = (size: number) => Math.round((size * scale) / 2) * 2
    const target = new BufferTarget()
    const conversion = await Conversion.init({
      input,
      output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }),
      tracks: 'primary',
      trim: { start: start + from, end: start + to },
      video: { width: even(wide), height: even(high), fit: 'fill', frameRate: READING_FPS, codec: 'avc', bitrate: RECORDING_BITS_PER_SECOND, allowRotationMetadata: false, forceTranscode: true },
      audio: { discard: true },
      tags: {},
      showWarnings: false,
    })
    if (!conversion.isValid) throw new SigningError('bad-video')
    signal.addEventListener('abort', () => void conversion.cancel(), { once: true })
    await conversion.execute()
    if (!target.buffer) throw new SigningError('bad-video')
    return new Blob([target.buffer], { type: 'video/mp4' })
  } finally {
    input.dispose()
  }
}
