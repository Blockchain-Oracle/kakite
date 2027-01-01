// Somebody says their name. Only where the computer writes down by itself what it hears, so nothing anybody says at home goes anywhere.
import type { Fault } from '@kakite/core/faults'
import { RATE } from '@kakite/core/hearing/heights'
import type { SoundLook } from '@kakite/core/hearing/known-sounds'
import { whyNot } from '@kakite/core/hearing/mac'
import { withNames, wordsOfNames } from '@kakite/core/hearing/names'
import { HEARS } from '@kakite/core/hearing/numbers'
import { bareName } from '@kakite/core/kept/thing'
import { device } from '../engine/device.ts'

const MOST_WORDS = 14
/** "Kemi, Mum, Mrs Ade": each of them, as it's compared. */
const namesIn = (called: string) =>
  called
    .split(/[,;/]+/)
    .map(bareName)
    .filter((name) => name.length > 1)

/** Asked when they switch it on, so nobody waits for their name on a Mac that can't write down what it hears. */
const ANSWERS_WITHIN_MS = 4_000
export function canHearNames(language: string): Promise<Fault | undefined> {
  const mac = device().home?.name
  if (!mac) return Promise.resolve(undefined)
  const { promise, resolve } = Promise.withResolvers<Fault | undefined>(),
    late = setTimeout(() => resolve(undefined), ANSWERS_WITHIN_MS)
  const stop = mac.hear((news) => {
    if ('ear' in news && news.ear.is !== 'asking' && news.ear.is !== 'getting') resolve(whyNot(news.ear.is))
  })
  mac.open(language)
  return promise.finally(() => {
    clearTimeout(late)
    stop()
    mac.close()
  })
}

/** `cannot`: why it doesn't right now, and nothing as soon as it does. */
export function nameEar({
  language,
  called,
  hears,
  cannot,
}: {
  language: () => string
  called: () => string
  hears: (words: string) => void
  cannot: (why: Fault | undefined) => void
}) {
  const mac = device().home?.name
  if (!mac) return undefined
  let before: Float32Array[] = [],
    isOpen = false,
    talkedAt = 0,
    againAt = 0
  const stop = mac.hear((news) => {
    if (!isOpen) return
    if ('ear' in news) {
      const why = whyNot(news.ear.is)
      if (why || news.ear.is === 'on') cannot(why)
      if (why) {
        againAt = performance.now() + HEARS.againAfterMs
        shut()
      }
      return
    }
    if (!('heard' in news)) return
    const names = namesIn(called()),
      said = withNames(news.heard.pieces, wordsOfNames([called()])).trim() || news.heard.words.trim(),
      its = ` ${bareName(said)} `
    if (names.some((name) => its.includes(` ${name} `))) hears(said.split(/\s+/).slice(-MOST_WORDS).join(' '))
  })
  const shut = () => {
    if (isOpen) {
      isOpen = false
      mac.close()
    }
  }
  return {
    /** What was said just before it knew that somebody talks is kept for a moment, because a name comes first. */
    piece(sound: Float32Array) {
      if (isOpen && performance.now() - talkedAt > HEARS.hushMs) shut()
      if (isOpen) return mac.feed?.(RATE, sound)
      before.push(Float32Array.from(sound))
      while (before.length * sound.length > (HEARS.beforeMs / 1_000) * RATE) before.shift()
    },
    look({ talk }: SoundLook) {
      if (!namesIn(called()).length) return shut()
      if (talk >= HEARS.voice) {
        talkedAt = performance.now()
        if (isOpen || performance.now() < againAt) return
        isOpen = true
        mac.open(language())
        for (const one of before) mac.feed?.(RATE, one)
        before = []
      }
    },
    close() {
      shut()
      stop()
    },
  }
}
