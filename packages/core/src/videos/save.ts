// Makes the film people send: the picture as it was, with its English in a strip below, where no hand is ever covered.
import { ROWS, SAVED_BITS_PER_PIXEL, SAVED_SIDE } from '../constants/videos'
import { READING_FPS } from '../constants/signing'
import { SigningError } from '../signing/contract'
import { type Film, openInput } from '../signing/passage'
import { type Line, lineAt } from './lines'
import type { Stretch } from './parts'

/** Past this, Chrome won't pass a file to another app. */
export const SHARES_UP_TO_BYTES = 48 * 1_048_576
/** From sharp to small. Fingers can still be told apart in the last one. */
const SIDES = [SAVED_SIDE, 720, 480] as const
const SOUND_BITS = 128_000

const even = (size: number) => Math.round(size / 2) * 2

/** The strip's measures, from the width: an upright film would cut its words off at the sides otherwise. */
export function stripFor(width: number, height: number) {
  const size = Math.round(width * (width > height ? 0.04 : 0.05))
  const rowHeight = size * 1.28
  const pad = size * 0.72
  return { size, rowHeight, pad, height: even(rowHeight * ROWS + pad * 2) }
}

function sizeFor({ wide, high }: Film, seconds: number, upTo: number) {
  const sizes = SIDES.map((side) => {
    const scale = Math.min(1, side / Math.min(wide, high))
    const [width, height] = [even(wide * scale), even(high * scale)]
    return { width, height, bits: Math.round(width * height * READING_FPS * SAVED_BITS_PER_PIXEL) }
  })
  return sizes.find(({ bits }) => ((bits + SOUND_BITS) * seconds) / 8 <= upTo) ?? sizes[SIDES.length - 1]!
}

type Pen = OffscreenCanvasRenderingContext2D

/** Fills the rows evenly, so there's never one lonely word on the second. */
function rowsOf(pen: Pen, text: string, width: number): string[] {
  const words = text.trim().split(/\s+/)
  const wide = (from: number, to: number) => pen.measureText(words.slice(from, to).join(' ')).width
  if (words.length < 2 || wide(0, words.length) <= width) return [words.join(' ')]
  let best = { at: 1, width: Infinity }
  for (let at = 1; at < words.length; at++) {
    const longest = Math.max(wide(0, at), wide(at, words.length))
    if (longest < best.width) best = { at, width: longest }
  }
  return [words.slice(0, best.at).join(' '), words.slice(best.at).join(' ')]
}

type Wanted = {
  film: Blob
  shape: Film
  range: Stretch
  /** None when it goes to somebody who signs. Then there's no strip under it either. */
  lines?: readonly Line[]
  /** The file is made to stay below this, as far as it can. */
  upTo?: number
  look: { paper: string; ink: string; font: string }
  signal: AbortSignal
  onProgress: (part: number) => void
}

export async function saveWithEnglish({ film, shape, range, lines, upTo = SHARES_UP_TO_BYTES, look, signal, onProgress }: Wanted): Promise<Blob> {
  const { BufferTarget, Conversion, Mp4OutputFormat, Output } = await import('mediabunny')
  const { input, track } = await openInput(film)
  try {
    const { width, height, bits } = sizeFor(shape, range.to - range.from, upTo)
    const strip = stripFor(width, height)
    const whole = lines ? height + strip.height : height
    const canvas = new OffscreenCanvas(width, whole)
    const pen = canvas.getContext('2d', { alpha: false })
    if (!pen) throw new SigningError('bad-video')
    const font = `600 ${strip.size}px ${look.font}`
    // A canvas doesn't wait for a font, it draws in another one.
    await document.fonts.load(font, 'English').catch(() => {})
    let drawn: Line | null | undefined = null
    const write = (line: Line | undefined) => {
      if (line === drawn) return
      drawn = line
      pen.fillStyle = look.paper
      pen.fillRect(0, height, width, strip.height)
      if (!line) return
      const side = strip.size
      Object.assign(pen, { font, fillStyle: look.ink, textAlign: 'center', textBaseline: 'middle' })
      pen.letterSpacing = `${-0.02 * strip.size}px`
      const rows = rowsOf(pen, line.text, width - side * 2)
      const first = height + strip.height / 2 - ((rows.length - 1) * strip.rowHeight) / 2
      for (const [i, row] of rows.entries()) pen.fillText(row, width / 2, first + i * strip.rowHeight, width - side)
    }
    const start = await track.getFirstTimestamp()
    const target = new BufferTarget()
    const conversion = await Conversion.init({
      input,
      output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }),
      tracks: 'primary',
      trim: { start: start + range.from, end: start + range.to },
      video: {
        width,
        height,
        fit: 'fill',
        codec: 'avc',
        bitrate: bits,
        allowRotationMetadata: false,
        forceTranscode: true,
        processedWidth: width,
        processedHeight: whole,
        process: (sample) => {
          sample.draw(pen, 0, 0, width, height)
          if (lines) write(lineAt(lines, range.from + sample.timestamp))
          return canvas
        },
      },
      // A phone writes where it was, and which phone it is.
      tags: {},
      showWarnings: false,
    })
    if (!conversion.isValid) throw new SigningError('bad-video')
    conversion.onProgress = onProgress
    signal.addEventListener('abort', () => void conversion.cancel(), { once: true })
    signal.throwIfAborted()
    await conversion.execute()
    if (!target.buffer) throw new SigningError('bad-video')
    return new Blob([target.buffer], { type: 'video/mp4' })
  } finally {
    input.dispose()
  }
}
