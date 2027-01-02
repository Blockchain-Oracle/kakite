import type { Size } from '@kakite/core/talk/who-stands-where'

/** How large the words may be: one sentence alone, several, and no smaller than this. */
export type Letters = { alone: number; several: number; least: number }
export const LETTERS: Record<Exclude<Size, 'line'>, Letters> = {
  page: { alone: 50, several: 34, least: 18 },
  small: { alone: 38, several: 26, least: 17 },
}
export const YOUR_LETTERS = { page: { alone: 44, least: 18 }, small: { alone: 36, least: 17 } } as const
