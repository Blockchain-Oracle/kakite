// A film on its way to somebody. It's made by itself as soon as it's there, and again after a word was changed,
// so when they press, drag or share, the file already exists.
import { FITS_EMAIL_BYTES, MADE_AFTER_MS } from '../constants/videos'
import { type Film, lookAtFilm } from '../signing/passage'
import type { Line } from './lines'
import { saveWithEnglish } from './save'

export type OutgoingNow = {
  film?: Blob
  shape?: Film
  lines: readonly Line[]
  /** The words stand under the picture. Off for somebody who signs. */
  hasWords: boolean
  /** More words are still coming. */
  isReading: boolean
  /** How far it is, from 0 to 1. */
  making?: number
  made?: File
  isBroken: boolean
}
const NOTHING: OutgoingNow = { lines: [], hasWords: true, isReading: false, isBroken: false }

type Look = { paper: string; ink: string; font: string }
type Options = { /** What it's called when it arrives. */ name: string; look: () => Look; /** The app takes hold of it first, so it can be handed on the moment it's there. */ hold?: (file: File, film: Blob) => Promise<void> }

export function createOutgoing({ name, look, hold }: Options) {
  let now = NOTHING
  let job: AbortController | undefined
  let soon: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<() => void>()
  const become = (next: OutgoingNow) => {
    now = next
    for (const listener of listeners) listener()
  }
  const set = (next: Partial<OutgoingNow>) => become({ ...now, ...next })
  const halt = () => {
    clearTimeout(soon)
    job?.abort()
    job = undefined
  }

  async function make() {
    const { film, shape, lines, hasWords } = now
    if (!film || !shape) return
    const mine = new AbortController()
    job = mine
    try {
      const made = await saveWithEnglish({
        film,
        shape,
        range: { from: 0, to: shape.seconds },
        lines: hasWords ? lines : undefined,
        upTo: FITS_EMAIL_BYTES,
        look: look(),
        signal: mine.signal,
        onProgress: (part) => !mine.signal.aborted && set({ making: part }),
      })
      if (mine.signal.aborted) return
      const file = new File([made], `${name}.mp4`, { type: 'video/mp4' })
      await hold?.(file, film)
      if (!mine.signal.aborted) set({ made: file, making: undefined })
    } catch {
      if (!mine.signal.aborted) set({ isBroken: true, making: undefined })
    }
  }
  /** Whatever was made before doesn't show what they see any more. */
  const plan = (after = 0) => {
    halt()
    const canStart = now.shape !== undefined && !(now.hasWords && now.isReading)
    set({ made: undefined, isBroken: false, making: canStart ? 0 : undefined })
    if (canStart) soon = setTimeout(() => void make(), after)
  }

  return {
    get: () => now,
    listen: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    open: async (film: Blob, linesOf: (seconds: number) => readonly Line[], { isReading = false } = {}) => {
      halt()
      become({ ...NOTHING, film, isReading })
      try {
        const shape = await lookAtFilm(film)
        if (now.film !== film) return
        set({ shape, ...(!isReading && { lines: linesOf(shape.seconds) }) })
        plan()
      } catch {
        if (now.film === film) set({ isBroken: true })
      }
    },
    /** What has been read of it so far, and later what they changed in it. */
    hear: (lines: readonly Line[], isReading: boolean) => {
      const isOver = now.isReading && !isReading
      const isNew = lines !== now.lines
      if (!now.film || (!isOver && !isNew)) return
      set({ lines, isReading, ...(isOver && lines.length === 0 && { hasWords: false }) })
      if (isOver) plan()
      else if (!isReading && now.hasWords) plan(MADE_AFTER_MS)
    },
    change: (id: string, text: string) => {
      set({ lines: now.lines.map((line) => (line.id === id ? { ...line, text, isTheirs: true } : line)) })
      if (now.hasWords) plan(MADE_AFTER_MS)
    },
    /** What they made of the words here, so the sentence it came from can say the same. */
    fixed: () => (now.lines.some(({ isTheirs }) => isTheirs) ? now.lines.map(({ text }) => text.trim()).filter(Boolean).join(' ') : undefined),
    withWords: (hasWords: boolean) => {
      set({ hasWords })
      plan()
    },
    again: () => plan(),
    /** They pressed before it was ready. False when there's nothing to hand on after all. */
    whenMade: () =>
      new Promise<boolean>((resolve) => {
        const check = () => {
          if (!now.made && !now.isBroken && now.film) return
          listeners.delete(check)
          resolve(now.made !== undefined)
        }
        listeners.add(check)
        check()
      }),
    close: () => {
      halt()
      become(NOTHING)
    },
  }
}

export type OutgoingFilm = ReturnType<typeof createOutgoing>
