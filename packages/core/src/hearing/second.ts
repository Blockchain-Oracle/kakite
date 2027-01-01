// A second ear behind any other one, for what isn't English. So nobody is ever asked which language they speak.
// The first one hears everything, at once and for nothing. Only a sentence that doesn't sound like English is heard again, by somebody who finds the language himself.
// It's decided sentence by sentence and never for a whole talk: languages can change in the middle, and a mistake costs one sentence.
import { baseOf, ENGLISH } from '../languages.ts'
import type { Ear, EarOptions, Hearing, OpensEar } from './ear.ts'
import { RATE } from './heights.ts'
import { newLately } from './lately.ts'
import { SECOND } from './numbers.ts'
import { wavOf } from './wav.ts'
import { isInEnglish } from './which-language.ts'

/** No `language`: it couldn't tell which one that was. */
export type HeardAgain = { words: string; language?: string | undefined }
export type HearsAgain = (sound: Blob, gone: AbortSignal) => Promise<HeardAgain>
/** Somebody talked from here to there. `quietMs`: and nobody since then. */
export type Talked = { from: number; to: number; quietMs: number }
type Needs = {
  again: HearsAgain
  /** Since then, as far as this device can tell a voice from any other sound. */
  talked?: ((since: number) => Talked | undefined) | undefined
  /** They didn't speak English until now, or most likely don't. Then a short sentence, whose words say nothing, is heard again too. */
  isOther?: (() => boolean) | undefined
}
/** One that's still being said. Somebody who doesn't stop is heard in pieces: `skips` words of it are in the pieces before. */
type Open = { at: number; from?: number; piece: number; skips: number }
/** They come out in the order they were said, also when one of them has to wait. */
type Place = { its?: Hearing }

/** The first ear wrote nothing down, so what the second one hears gets a name of its own. */
const UNWRITTEN = 'unwritten'
const tokens = (words: string) => words.split(/\s+/).filter(Boolean)

/** Nobody else could hear it. English with an accent is still English, and anything else is a guess. */
const asItWas = (it: Hearing, isAfterOther: boolean): Hearing =>
  !it.words || isInEnglish({ words: it.words }, isAfterOther) ? it : { ...it, isGuess: true }

export const withSecond =
  (opens: OpensEar, { again, talked, isOther: wasOther = () => false }: Needs): OpensEar =>
  (options: EarOptions): Ear => {
    const lately = newLately(),
      gone = new AbortController(),
      open = new Map<string, Open>(),
      places: Place[] = []
    let endedAt = performance.now(),
      /** The last one wasn't English, as far as anybody knows. */ isOther = wasOther(),
      /** How many sentences there were, so an answer that comes late changes nothing about the ones after it. */ count = 0,
      lateMs = 0

    /* ---------- they come out in their order ---------- */

    function comesOut() {
      while (places[0]?.its) {
        const { its } = places.shift()!
        // Somebody made a sound, and it was no sentence.
        const isNothing = !its?.words && its?.id.startsWith(UNWRITTEN)
        if (!gone.signal.aborted && its && !isNothing) options.hears(its)
      }
    }
    const says = (its: Hearing) => {
      places.push({ its })
      comesOut()
    }

    /* ---------- heard again ---------- */

    async function inTime(sound: Blob) {
      const late = Promise.withResolvers<undefined>(),
        tooLong = new AbortController(),
        timer = setTimeout(() => {
          late.resolve(undefined)
          tooLong.abort()
        }, SECOND.waitsMs)
      try {
        return await Promise.race([again(sound, AbortSignal.any([gone.signal, tooLong.signal])), late.promise])
      } catch {
        return undefined
      } finally {
        clearTimeout(timer)
      }
    }
    async function heardAgain(it: Hearing, sound: Float32Array, isAfterOther: boolean): Promise<Hearing> {
      const got = await inTime(wavOf(sound, RATE)),
        words = got?.words.trim()
      if (!got) return asItWas(it, isAfterOther)
      // Nobody said anything, or nobody could tell what. What stood there doesn't go.
      if (!words) return it.words ? { ...it, isGuess: true } : it
      const its = { id: it.id, words, isFinal: true }
      if (!got.language) return { ...its, isGuess: true }
      return baseOf(got.language) === ENGLISH ? its : { ...its, language: got.language }
    }
    function looksAgain(it: Hearing, from: number, to: number) {
      const sound = lately.between(from, to),
        isAfterOther = isOther,
        mine = ++count
      isOther = true
      if (!sound.length) return says(asItWas(it, isAfterOther))
      const place: Place = {}
      places.push(place)
      if (it.words) options.hears({ id: it.id, words: it.words, isFinal: false, isGuess: true })
      void heardAgain(it, sound, isAfterOther).then((its) => {
        if (mine === count) isOther = Boolean(its.language ?? its.isGuess)
        place.its = its
        comesOut()
      })
    }

    /* ---------- what the first one writes down ---------- */

    const openOf = (id: string) => {
      const there = open.get(id) ?? { at: performance.now(), piece: 0, skips: 0 }
      open.set(id, there)
      return there
    }
    const pieceOf = (it: Hearing, { piece, skips }: Open): Hearing => ({
      ...it,
      ...(piece > 0 && { id: `${it.id}+${piece}`, words: tokens(it.words).slice(skips).join(' ') }),
    })
    const startOf = ({ at, from }: Open) => Math.max(endedAt, from ?? lately.beganBefore(at - lateMs))

    function draft(it: Hearing) {
      const now = performance.now(),
        mine = openOf(it.id),
        its = pieceOf(it, mine)
      if (!its.words) return
      if (isInEnglish(its, isOther)) return options.hears(its)
      const from = startOf(mine)
      if (now - from < SECOND.mostMs) return options.hears({ ...its, isGuess: true })
      const to = lately.quietest(now - SECOND.cutsInMs, now)
      looksAgain({ ...its, isFinal: true }, from, to)
      open.set(it.id, { at: now, from: to, piece: mine.piece + 1, skips: tokens(it.words).length })
    }
    function sentence(it: Hearing) {
      const now = performance.now(),
        mine = openOf(it.id),
        its = pieceOf(it, mine),
        from = startOf(mine),
        to = lately.quietest(now - lateMs - SECOND.pauseMs, now)
      open.delete(it.id)
      endedAt = to
      if (!its.words || !isInEnglish(its, isOther)) return looksAgain(its, from, to)
      isOther = false
      count += 1
      says(its)
    }
    /** Somebody talked, and no word of it came: that's what another language is to an ear that only knows English. */
    function looksForMore() {
      if (open.size) return
      const its = talked?.(Math.max(endedAt, performance.now() - SECOND.keepsMs))
      if (!its) return
      const isLong = its.to - its.from > SECOND.mostMs
      if (its.quietMs < lateMs + SECOND.unwrittenMs && !isLong) return
      endedAt = isLong ? lately.quietest(its.to - SECOND.cutsInMs, its.to) : its.to
      if (its.to - its.from < SECOND.leastMs) return
      looksAgain(
        { id: `${UNWRITTEN}${count}`, words: '', isFinal: true },
        its.from - SECOND.beforeMs,
        endedAt + SECOND.beforeMs,
      )
    }

    const stops = options.gives?.(
      (sound) => {
        lately.take(sound)
        looksForMore()
      },
      () => lately.close(),
    )
    const ear = opens({ ...options, hears: (it) => (it.isFinal ? sentence(it) : draft(it)) })
    ;({ lateMs } = ear)
    return {
      ...ear,
      close() {
        gone.abort()
        stops?.()
        lately.close()
        ear.close()
      },
    }
  }
