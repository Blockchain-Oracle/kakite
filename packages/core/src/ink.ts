// Where something stands on a picture, seen by how much it changes from one dot to the next. So a number doesn't land on the words of a photo, and a highlighter knows whether it lies on light or on dark.
import type { Box } from './seeing.ts'

/** The picture is made this wide first. Small print is still a change of light then, and it takes no time. */
export const INK_WIDE = 480
const CELL = 4,
  CHANGES = 44,
  DARK = 118

/** `busy`: rows of dots with something in them. */
export type Ink = { busy: Box[]; isDark: (box: Box) => boolean }

const within = (value: number, end: number) => Math.max(0, Math.min(end - 1, Math.floor(value)))

/** `pixels`: four numbers for each dot, the colours first. `scale`: how many of the picture's own dots make one of these. */
export function inkOf(pixels: ArrayLike<number>, width: number, height: number, scale: number): Ink {
  const across = Math.ceil(width / CELL),
    down = Math.ceil(height / CELL),
    light = new Float32Array(across * down),
    busy: Box[] = [],
    cell = CELL * scale
  for (let row = 0; row < down; row += 1) {
    let from = -1
    for (let column = 0; column <= across; column += 1) {
      let least = 255,
        most = 0,
        sum = 0,
        count = 0
      for (let y = row * CELL; y < Math.min(height, (row + 1) * CELL); y += 1)
        for (let x = column * CELL; x < Math.min(width, (column + 1) * CELL); x += 1) {
          const at = (y * width + x) * 4,
            one = (pixels[at]! + pixels[at + 1]! * 2 + pixels[at + 2]!) / 4
          least = Math.min(least, one)
          most = Math.max(most, one)
          sum += one
          count += 1
        }
      if (column < across) light[row * across + column] = sum / Math.max(1, count)
      const isBusy = column < across && most - least > CHANGES
      if (isBusy && from < 0) from = column
      if (!isBusy && from >= 0) {
        busy.push([from * cell, row * cell, (column - from) * cell, cell])
        from = -1
      }
    }
  }
  const isDark = ([x, y, w, h]: Box) => {
    const all: number[] = []
    for (let row = within(y / cell, down); row <= within((y + h) / cell, down); row += 1)
      for (let column = within(x / cell, across); column <= within((x + w) / cell, across); column += 1)
        all.push(light[row * across + column]!)
    return all.reduce((sum, one) => sum + one, 0) / Math.max(1, all.length) < DARK
  }
  return { busy, isDark }
}
