// How long something takes, the way people say it. The same in every language here.
import { PART_TAKES } from '../constants/videos'

/** 75 → "1 min 15 s". */
export const length = (seconds: number) => {
  const all = Math.max(1, Math.round(seconds))
  const [minutes, rest] = [Math.floor(all / 60), all % 60]
  return [minutes > 0 && `${minutes} min`, (rest > 0 || minutes === 0) && `${rest} s`].filter(Boolean).join(' ')
}

/** Nobody needs to know it to the second. 23 → "20 s", 64 → "1 min". */
export const about = (seconds: number) => (seconds < 55 ? `${Math.max(10, Math.round(seconds / 10) * 10)} s` : `${Math.round(seconds / 60)} min`)

/** When the first lines of a video come, out of the whole wait. */
export const firstLinesIn = (wait: number) => about(Math.min(PART_TAKES.startS + PART_TAKES.waitS, wait))
