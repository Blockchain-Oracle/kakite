// Hearing that the Mac does by itself. Nothing of it goes over the internet, and it says how sure it is of each word.
// It gives a sentence in pieces, all at the same moment, and puts the marks in. So a sentence is over where its mark is.
import { Fault, type FaultCode } from '../faults.ts'
import type { Ear, EarOptions } from './ear.ts'
import { levelOf, type Mic } from './mic.ts'
import { withNames, wordsOfNames, type Piece } from './names.ts'
import { MAC } from './numbers.ts'
import { settle, type Unsure } from './sure.ts'

/** `asking`: the Mac asks them right now if we may. */
export type EarIs = 'on' | 'asking' | 'getting' | 'tooOld' | 'notAllowed' | 'noInternet' | 'lost'
export type MacHeard =
  | {
      heard: {
        words: string
        isFinal: boolean
        pieces: Piece[]
        /** What it could have been too, the likeliest first. */ others: string[]
      }
    }
  | { ear: { is: EarIs; /** Of what's being fetched, from 0 to 1. */ part?: number | null } }
  | { loud: { decibels: number } }
  /** The sound of an app, for telling its voices apart: whole numbers of two bytes, 16,000 a second, written as letters. */
  | { piece: { sound: string } }
/** `feed`: only for a sound that comes from our own page. */
export type MacHears = {
  open: () => void
  close: () => void
  hear: (news: (it: MacHeard) => void) => () => void
  feed?: (rate: number, sound: Float32Array) => void
}

/** As a page has its sound: from -1 to 1. */
export function soundOf(letters: string) {
  const bytes = Uint8Array.from(atob(letters), (one) => one.charCodeAt(0))
  return Float32Array.from(new Int16Array(bytes.buffer, 0, bytes.length >> 1), (one) => one / 32_768)
}

/** What an app plays, for a talk that thinks it's a microphone. */
export const micOf = (hears: MacHears['hear']) => async (): Promise<Mic> => {
  let loud: number | undefined
  const close = hears((news) => {
    if ('loud' in news) loud = levelOf(news.loud.decibels)
  })
  return {
    level: () => loud,
    rawLevel: () => undefined,
    sound: (take) =>
      hears((news) => {
        if ('piece' in news) take(soundOf(news.piece.sound))
      }),
    openRaw: async () => {},
    gone: () => () => {},
    close,
  }
}

/** Only while somebody talks in it. `back`: how far back the first words of it lie, in seconds. */
export function restingEar({
  hears,
  write,
  stop,
}: {
  hears: MacHears['hear']
  write: (back: number) => void
  stop: () => void
}) {
  const takers = new Set<(it: MacHeard) => void>()
  let isWanted = false,
    isOn = false,
    half = '',
    /** The talk opens its ear a moment after somebody began. */ waiting = 0
  const stops = hears((it) => {
    if (!isOn) return
    if ('heard' in it) half = it.heard.isFinal ? '' : it.heard.words
    for (const take of takers) take(it)
  })
  const mac: MacHears = {
    open() {
      isWanted = true
      if (isOn) write(waiting)
      waiting = 0
    },
    // Whoever goes to another place in it closes it, and opens it again at once.
    close() {
      isWanted = false
      queueMicrotask(() => {
        if (!isWanted) stop()
      })
    },
    hear(news) {
      takers.add(news)
      return () => {
        takers.delete(news)
      }
    },
  }
  return {
    mac,
    talks(is: boolean, back = 0) {
      if (is === isOn) return
      isOn = is
      if (is) {
        if (isWanted) write(back)
        else waiting = back
        return
      }
      stop()
      // What was heard of the last sentence was still said.
      if (half)
        for (const take of takers)
          take({ heard: { words: half, isFinal: true, pieces: [{ words: half, sure: 1 }], others: [] } })
      half = ''
    },
    close() {
      isOn = false
      stops()
      takers.clear()
      stop()
    },
  }
}

const WHY: Partial<Record<EarIs, FaultCode>> = {
  tooOld: 'mac-too-old',
  notAllowed: 'may-not-hear',
  noInternet: 'no-internet',
  lost: 'hears-nothing',
}
/** Why it can't, when it says so. */
export const whyNot = (is: EarIs) => {
  const code = WHY[is]
  return code && new Fault(code)
}
const ENDS = /[.?!…。？！]["”’)\]]*\s*$/

/** `names`: what's likely to come up, as they gave it. */
export const macEar =
  (mac: MacHears, names: () => readonly string[] = () => []) =>
  ({ track, hears, sound, lost, back, getting }: EarOptions): Ear => {
    let id = 1,
      done = '',
      unsure: Unsure[] = [],
      /** How sure it was of each piece, and how long that was. */ sures: { sure: number; long: number }[] = [],
      isOver = false,
      isLost = false,
      isLoud = false,
      loudAt = 0,
      ends: ReturnType<typeof setTimeout> | undefined,
      again: ReturnType<typeof setTimeout> | undefined,
      stopsFeeding: (() => void) | undefined
    const finish = () => {
      clearTimeout(ends)
      const words = done.trim()
      const long = sures.reduce((sum, one) => sum + one.long, 0),
        sure = long ? sures.reduce((sum, one) => sum + one.sure * one.long, 0) / long : 1
      if (words) hears({ id: `m${id}`, words, isFinal: true, unsure, sure })
      id += 1
      done = ''
      unsure = []
      sures = []
    }
    const stops = mac.hear((news) => {
      if (isOver || 'piece' in news) return
      if ('loud' in news) {
        const now = performance.now()
        if (news.loud.decibels > MAC.voiceFrom) loudAt = now
        const is = loudAt > 0 && now - loudAt < MAC.quietAfterMs
        if (is !== isLoud) {
          isLoud = is
          sound(is)
        }
        return
      }
      if ('ear' in news) {
        const { is, part } = news.ear
        if (is === 'getting') return getting?.(part ?? 0)
        getting?.(undefined)
        if (is === 'asking') return
        if (is === 'on') {
          if (isLost) {
            isLost = false
            back()
          }
          return
        }
        isLost = true
        finish()
        lost(new Fault(WHY[is] ?? 'hears-nothing'))
        // The other ones stay as they are until somebody changes something.
        if (is === 'lost') again = setTimeout(open, MAC.againAfterMs)
        return
      }
      const { words, isFinal, pieces, others } = news.heard
      clearTimeout(ends)
      if (!isFinal) {
        if (words.trim()) hears({ id: `m${id}`, words: (done + words).trim(), isFinal: false })
        return
      }
      const isSure = pieces.every(({ sure }) => sure >= MAC.sureOfNumber),
        its = withNames(pieces, wordsOfNames(names()))
      // "$14.50" for "1450", and "15" that could have been "50".
      // It says every other reading once, so one is enough. But only of a word it wasn't sure of itself.
      const settled = isSure ? { words: its, unsure: [] } : settle(its, others.toReversed(), 1),
        space = /^\s/.test(words) ? ' ' : ''
      sures.push(...pieces.map((one) => ({ sure: one.sure, long: one.words.trim().length })))
      done += isSure ? its : `${space}${settled.words}${/\s$/.test(words) ? ' ' : ''}`
      unsure = [
        ...unsure,
        ...settled.unsure.filter(({ word }) =>
          pieces.some((one) => one.sure < MAC.sureOfNumber && one.words.includes(word)),
        ),
      ]
      // Somebody who stops in the middle of a sentence has still said it.
      if (ENDS.test(done)) finish()
      else ends = setTimeout(finish, MAC.endsAfterMs)
    })
    function open() {
      if (isOver) return
      mac.open()
      if (track && mac.feed) {
        stopsFeeding?.()
        stopsFeeding = feeds(track, mac.feed)
      }
    }
    open()
    return {
      lateMs: MAC.lateMs,
      // What the Mac says itself doesn't make it deaf.
      again() {},
      close() {
        isOver = true
        clearTimeout(ends)
        clearTimeout(again)
        stops()
        stopsFeeding?.()
        mac.close()
      },
    }
  }

/** The microphone of this page, on its way to the Mac's own hearing. */
function feeds(track: MediaStreamTrack, feed: NonNullable<MacHears['feed']>) {
  // A track of its own, so stopping this one doesn't take the microphone away.
  const mine = track.clone(),
    reader = new (
      globalThis as unknown as {
        MediaStreamTrackProcessor: new (of: { track: MediaStreamTrack }) => { readable: ReadableStream<AudioData> }
      }
    ).MediaStreamTrackProcessor({ track: mine }).readable.getReader()
  void (async () => {
    let kept: Float32Array[] = [],
      count = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return
      const its = new Float32Array(value.numberOfFrames),
        rate = value.sampleRate
      value.copyTo(its, { planeIndex: 0, format: 'f32-planar' })
      value.close()
      kept.push(its)
      count += its.length
      if (count < (rate * MAC.feedMs) / 1_000) continue
      const all = new Float32Array(count)
      let at = 0
      for (const one of kept) {
        all.set(one, at)
        at += one.length
      }
      kept = []
      count = 0
      feed(rate, all)
    }
  })().catch(() => {})
  return () => {
    mine.stop()
    void reader.cancel().catch(() => {})
  }
}
