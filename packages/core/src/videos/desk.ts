// Works on one video: looks along it, cuts it where the hands rest, has the parts read, and keeps every change.
// It lives outside the screens, so reading goes on while they use something else.
import { CHECKED_UP_TO_S, LEFT_FOR_TODAY_S, LONGEST_VIDEO_S, LOOKS_PER_SECOND, PARTS_AT_ONCE, TRY_AGAIN_MS } from '../constants/videos'
import { CHECK, pause, startReading, waitForWords } from '../signing/api'
import { saysTheSame } from '../signing/compare'
import { type Failure, SigningError, type Words } from '../signing/contract'
import { leftToday } from '../signing/left'
import { cutPassage, lookAtFilm } from '../signing/passage'
import { stillOf } from '../kept/still'
import { type Line, linesFrom, settle, takeOther, withDoubts } from './lines'
import { lookAlong } from './look'
import { type Stretch, nextPart, stretchOf } from './parts'
import { type Part, type Video, keepVideo, keptVideo, updateVideo } from './store'

/** Nothing more can be read until something changes: tomorrow, or never. */
const HOLDS = new Set<Failure>(['your-day-used', 'day-used', 'no-credit', 'not-allowed'])
/** Worth asking again, by itself. */
const PASSES = new Set<Failure>(['offline', 'busy', 'too-slow', 'unknown', 'clip-gone'])
/** A long part takes the careful reader about as long as it lasts. Four at once can take longer. */
const PATIENCE_MS = 150_000
const SAVES_AFTER_MS = 400

export type DeskNow = {
  step: 'empty' | 'opening' | 'open'
  video?: Video
  film?: Blob
  /** Being looked at or read this moment. */
  isGoing: boolean
  /** All read, and the second reader is going over it. Nothing waits for that. */
  isChecking: boolean
  /** The line that's being read again, and what came of the last one. */
  again?: { id: string; state: 'reading' | 'same' | 'failed' }
  /** Why it stopped before the end. */
  held?: Failure | 'other-tab'
  /** Waiting for the line to come back. It goes on by itself. */
  isWaiting: boolean
  /** Why the last file couldn't be opened. */
  refused?: 'bad-video' | 'too-long'
  /** It will still be here after the page is closed. */
  isKept: boolean
}

const EMPTY: DeskNow = { step: 'empty', isGoing: false, isChecking: false, isWaiting: false, isKept: false }
/** Parts of a short film that only one reader has seen. */
const waitsForACheck = ({ range, parts }: Video) => (range.to - range.from <= CHECKED_UP_TO_S ? parts.filter(({ state, isChecked }) => state === 'read' && !isChecked) : [])

type Options = { base?: string; mayKeep: () => boolean }

export function createVideoDesk({ base, mayKeep }: Options) {
  let now = EMPTY
  let work: AbortController | undefined
  let lineWork: AbortController | undefined
  let running: Promise<unknown> | undefined
  let saving: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<() => void>()

  const set = (next: Partial<DeskNow>) => {
    now = { ...now, ...next }
    for (const listener of listeners) listener()
  }
  const save = () => {
    clearTimeout(saving)
    saving = undefined
    if (now.video && now.isKept) void updateVideo(now.video).catch(() => set({ isKept: false }))
  }
  const change = (next: Partial<Video>) => {
    if (!now.video) return
    set({ video: { ...now.video, ...next } })
    saving ??= setTimeout(save, SAVES_AFTER_MS)
  }
  const changePart = (id: string, next: Partial<Part>) => change({ parts: now.video?.parts.map((part) => (part.id === id ? { ...part, ...next } : part)) })
  const changed = () =>
    new Promise<void>((resolve) => {
      const once = () => {
        listeners.delete(once)
        resolve()
      }
      listeners.add(once)
    })

  /** Walks through the film and hands out parts as soon as it's clear where they end. */
  async function look(film: Blob, signal: AbortSignal) {
    const video = now.video
    if (!video || video.isLooked) return
    const hands = [...video.hands]
    let { cutTo } = video
    const cut = (isAll: boolean) => {
      const parts: Part[] = []
      for (let next = nextPart(hands, cutTo, isAll); next && next.upTo > cutTo; next = nextPart(hands, cutTo, isAll)) {
        cutTo = next.upTo
        if (next.part) parts.push({ ...next.part, id: crypto.randomUUID(), state: 'waiting' })
      }
      change({ hands: [...hands], cutTo, isLooked: isAll, ...(parts.length > 0 && { parts: [...(now.video?.parts ?? []), ...parts] }) })
    }
    for await (const height of lookAlong(film, hands.length, video.range.to, signal)) {
      hands.push(height)
      if (hands.length % (LOOKS_PER_SECOND * 2) === 0) cut(false)
    }
    if (!signal.aborted) cut(true)
  }

  async function wordsOf(film: Blob, part: Part, signal: AbortSignal): Promise<Words> {
    const asked = { id: part.id, reader: 'careful', base, signal } as const
    if (part.wasSent) {
      try {
        return await waitForWords({ ...asked, patience: PATIENCE_MS })
      } catch (error) {
        if (!(error instanceof SigningError && error.failure === 'clip-gone')) throw error
      }
    }
    const clip = await cutPassage(film, part, signal)
    await startReading({ ...asked, clip })
    changePart(part.id, { wasSent: true })
    return waitForWords({ ...asked, patience: PATIENCE_MS })
  }

  async function read(film: Blob, part: Part, signal: AbortSignal) {
    changePart(part.id, { state: 'reading', why: undefined })
    for (let tries = 0; ; tries++)
      try {
        const { segments } = await wordsOf(film, now.video?.parts.find(({ id }) => id === part.id) ?? part, signal)
        let many = 0
        const lines = settle(linesFrom(segments, part.from, part.to, () => `${part.id}.${many++}`), part.to)
        change({
          parts: now.video?.parts.map((one) => (one.id === part.id ? { ...one, state: 'read' } : one)),
          lines: [...(now.video?.lines ?? []), ...lines].toSorted((one, other) => one.from - other.from),
        })
        return
      } catch (error) {
        if (signal.aborted) return
        const why = error instanceof SigningError ? error.failure : 'bad-video'
        if (HOLDS.has(why)) {
          changePart(part.id, { state: 'waiting' })
          throw error
        }
        if (!PASSES.has(why) || (why === 'unknown' && tries === TRY_AGAIN_MS.length)) return changePart(part.id, { state: 'failed', why })
        set({ isWaiting: true })
        await untilBetter(TRY_AGAIN_MS[Math.min(tries, TRY_AGAIN_MS.length - 1)] ?? 0, signal)
        set({ isWaiting: false })
      }
  }

  async function readAll(film: Blob, signal: AbortSignal) {
    while (!signal.aborted && now.video) {
      const next = now.video.parts.find(({ state }) => state === 'waiting')
      if (next) await read(film, next, signal)
      else if (now.video.isLooked) return
      else await changed()
    }
  }

  /** The second reader goes over one part. If it can't, the lines are as good as they were. */
  async function check(film: Blob, part: Part, signal: AbortSignal) {
    const asked = { id: part.id, reader: 'quick', base, signal } as const
    const clip = await cutPassage(film, part, signal)
    await startReading({ ...asked, clip, isCheck: CHECK.isCheck })
    const { segments } = await waitForWords({ ...asked, patience: PATIENCE_MS })
    if (signal.aborted || !now.video) return
    const [mine, others] = [now.video.lines.filter((line) => line.id.startsWith(part.id)), now.video.lines.filter((line) => !line.id.startsWith(part.id))]
    let many = 0
    const heard = linesFrom(segments, part.from, part.to, () => String(many++))
    change({ lines: [...others, ...withDoubts(mine, heard)].toSorted((one, other) => one.from - other.from) })
    changePart(part.id, { isChecked: true })
  }

  async function checkAll(film: Blob, signal: AbortSignal) {
    const waiting = now.video ? waitsForACheck(now.video) : []
    const seconds = waiting.reduce((all, { from, to }) => all + to - from, 0)
    // Nobody should find their day used up by a check they never asked for.
    if (waiting.length === 0 || (leftToday.get() ?? Infinity) - seconds < LEFT_FOR_TODAY_S) return
    set({ isChecking: true })
    const next = async () => {
      for (let part = waiting.shift(); part && !signal.aborted; part = waiting.shift()) await check(film, part, signal).catch(() => {})
    }
    await Promise.all(Array.from({ length: PARTS_AT_ONCE }, next))
    if (!signal.aborted) set({ isChecking: false })
  }

  /** One line's own stretch, looked at once more. What it says is offered, never put in its place. */
  async function readLine(id: string) {
    const [line, film] = [now.video?.lines.find((one) => one.id === id), now.film]
    if (!line || !film || !now.video || now.again?.state === 'reading') return
    set({ again: { id, state: 'reading' } })
    const { signal } = (lineWork = new AbortController())
    const settleAt = (state?: 'same' | 'failed') => !signal.aborted && set({ again: state && { id, state } })
    try {
      const asked = { id: crypto.randomUUID(), reader: 'careful', base, signal } as const
      const clip = await cutPassage(film, stretchOf(now.video.hands, line), signal)
      await startReading({ ...asked, clip })
      const { text } = await waitForWords({ ...asked, patience: PATIENCE_MS })
      const current = now.video.lines.find((one) => one.id === id)
      if (signal.aborted || !current) return
      if (!text || saysTheSame(current.text, text)) return settleAt(text ? 'same' : 'failed')
      change({ lines: now.video.lines.map((one) => (one.id === id ? { ...one, other: { text, ids: [id] } } : one)) })
      settleAt()
    } catch {
      settleAt('failed')
    }
  }

  function run(film: Blob) {
    const before = running
    work?.abort()
    const mine = new AbortController()
    work = mine
    set({ isChecking: false })
    // The last run has to let go of the video first, or it would look as if another tab had it.
    running = Promise.resolve(before).then(() => (work === mine ? runNow(film, mine) : undefined))
    return running
  }

  async function runNow(film: Blob, mine: AbortController) {
    const { signal } = mine
    set({ isGoing: true, held: undefined, isWaiting: false })
    // A part that was being read when the page went away is asked for again. It isn't paid for again.
    change({ isStarted: true, parts: now.video?.parts.map((part) => (part.state === 'reading' ? { ...part, state: 'waiting' } : part)) })
    let held: DeskNow['held']
    try {
      await holding(now.video?.id ?? '', signal, async () => {
        await Promise.all([look(film, signal), ...Array.from({ length: PARTS_AT_ONCE }, () => readAll(film, signal))])
        if (signal.aborted) return
        set({ isGoing: false })
        await checkAll(film, signal)
      })
    } catch (error) {
      held = error instanceof OtherTab ? 'other-tab' : error instanceof SigningError ? error.failure : 'bad-video'
    }
    if (work !== mine) return
    mine.abort()
    set({ isGoing: false, isWaiting: false, isChecking: false, held })
    save()
  }

  const stop = () => {
    work?.abort()
    lineWork?.abort()
    work = undefined
    set({ isGoing: false, isWaiting: false, isChecking: false, again: undefined })
    save()
  }

  return {
    get: () => now,
    listen: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },

    /** A file, or something just filmed. Nothing is sent before `start`. */
    open: async (film: Blob, name: string) => {
      stop()
      const mine = new AbortController()
      work = mine
      set({ ...EMPTY, step: 'opening' })
      try {
        const shape = await lookAtFilm(film)
        if (mine.signal.aborted) return
        if (shape.seconds > LONGEST_VIDEO_S) throw new SigningError('too-long')
        const video: Video = {
          id: crypto.randomUUID(),
          name,
          at: Date.now(),
          film: shape,
          range: { from: 0, to: shape.seconds },
          hands: [],
          cutTo: 0,
          isLooked: false,
          parts: [],
          lines: [],
          isStarted: false,
        }
        set({ step: 'open', video, film })
        void stillOf(film).then((still) => now.video?.id === video.id && change({ still }))
      } catch (error) {
        if (!mine.signal.aborted) set({ ...EMPTY, refused: error instanceof SigningError && error.failure === 'too-long' ? 'too-long' : 'bad-video' })
      }
    },

    /** One from before. What wasn't finished goes on by itself. */
    goBackTo: async (id: string) => {
      stop()
      set({ ...EMPTY, step: 'opening' })
      const kept = await keptVideo(id).catch(() => undefined)
      if (!kept) return set({ ...EMPTY, refused: 'bad-video' })
      const { isStarted, isLooked, parts } = kept.video
      const isGoing = isStarted && (!isLooked || parts.some(({ state }) => state === 'waiting' || state === 'reading'))
      set({ step: 'open', ...kept, isKept: true, isGoing })
      if (isGoing || (isStarted && waitsForACheck(kept.video).length > 0)) await run(kept.film)
    },

    start: async (range: Stretch) => {
      const { video, film } = now
      if (!video || !film || now.isGoing) return
      const from = Math.floor(range.from * LOOKS_PER_SECOND)
      // The looks before it are empty, so every look stays where it was in the film.
      set({ isGoing: true, video: { ...video, range, hands: Array<number>(from).fill(0), cutTo: from, isStarted: true } })
      if (mayKeep() && now.video) await keepVideo(now.video, film).then(() => set({ isKept: true }), () => {})
      void navigator.storage?.persist?.()
      await run(film)
    },
    goOn: () => now.film && void run(now.film),
    stop,
    close: () => {
      stop()
      set(EMPTY)
    },

    readAgain: (id: string) => {
      changePart(id, { state: 'waiting', why: undefined, wasSent: false })
      if (!now.isGoing && now.film) void run(now.film)
    },
    readLine: (id: string) => void readLine(id),
    takeOther: (id: string) => now.video && change({ lines: takeOther(now.video.lines, id) }),
    changeLines: (lines: Line[]) => change({ lines }),
    rename: (name: string) => change({ name }),
  }
}

export type VideoDesk = ReturnType<typeof createVideoDesk>

/** The wait before trying again, cut short when the line comes back or the lid is opened. */
async function untilBetter(ms: number, signal: AbortSignal) {
  const better = new AbortController()
  const go = () => better.abort()
  addEventListener('online', go, { signal: better.signal })
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && go(), { signal: better.signal })
  await pause(ms, AbortSignal.any([signal, better.signal])).catch(() => {})
  better.abort()
}

class OtherTab extends Error {}

/** Two tabs reading the same video would undo each other's work. */
async function holding(id: string, signal: AbortSignal, work: () => Promise<unknown>) {
  if (!navigator.locks) return work()
  return navigator.locks.request(`video-${id}`, { ifAvailable: true }, async (lock) => {
    if (!lock) throw new OtherTab()
    // A stopped run may still be finishing a cut. The next one shouldn't have to wait for it.
    const stopped = new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }))
    return Promise.race([work(), stopped])
  })
}
