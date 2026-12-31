// What this computer plays: does somebody talk in it? A song isn't written down and nothing comes up for it. No sound is kept, and none leaves the device.
import { Fault } from '../faults.ts'
import type { Ear, EarOptions, Hearing } from './ear.ts'
import { RATE, SOUND_SAMPLES } from './heights.ts'
import type { SoundLook } from './known-sounds.ts'
import { PLAYS } from './numbers.ts'
import type { Named } from './sounds.ts'
import type { SoundNews, SoundOrder } from './sounds.worker.ts'
import type { GivesSound } from './voices.ts'

/** What was found out about one of them so far. */
export function newJudge() {
  const last: number[] = []
  let talkedAt = -Infinity,
    since: number | undefined,
    heardAt = -Infinity,
    sungAt = -Infinity
  const said = new Map<Named, number>()
  return {
    /** A small word for it, the first time in a while. */
    hear({
      at,
      talk,
      music,
      sings,
      named,
    }: Pick<SoundLook, 'at' | 'talk' | 'music' | 'sings' | 'named'>): Named | undefined {
      heardAt = at
      // With instruments nobody takes it for talk, and whoever talks right after it isn't kept waiting.
      if (sings >= PLAYS.sings && music < PLAYS.without) sungAt = at
      last.push(talk)
      if (last.length > PLAYS.looks) last.shift()
      const isOn = at - talkedAt < PLAYS.restsMs
      if (!isOn) since = undefined
      const isOneWord =
        last.length > 1 && last.at(-2)! >= PLAYS.oneWord && talk < PLAYS.quietAgain && music < PLAYS.without
      if (
        isOn
          ? talk >= PLAYS.goesOn
          : isOneWord ||
            (last.length === PLAYS.looks && last.reduce((sum, one) => sum + one, 0) / PLAYS.looks >= PLAYS.talks)
      ) {
        talkedAt = at
        since ??= at
      }
      if (
        !named ||
        isOn ||
        talk >= PLAYS.without ||
        music >= PLAYS.without ||
        at - (said.get(named) ?? -Infinity) < PLAYS.namedAgainMs
      )
        return undefined
      said.set(named, at)
      return named
    },
    /** Somebody talks in it, or did a moment ago. */
    talks: (at: number) => at - talkedAt < PLAYS.restsMs && at - sungAt >= PLAYS.sungMs,
    /** For how long now, with short pauses in it. */
    talkedFor: (at: number) =>
      since === undefined || at - talkedAt >= PLAYS.restsMs || at - sungAt < PLAYS.sungMs ? 0 : at - since,
    /** Nothing at all could be heard for so long. */
    silentFor: (at: number) => at - heardAt,
  }
}
export type Judge = ReturnType<typeof newJudge>

const newWorker = () => new Worker(new URL('./sounds.worker.ts', import.meta.url), { type: 'module', name: 'sounds' })

type Told = {
  /** From now on it can tell. */
  ready?: () => void
  /** Another look, so something about it may have changed. */
  looked: (of: string, judge: Judge) => void
  named: (of: string, what: Named) => void
  gone: (why: Fault) => void
}
/** Several sounds at once, each by its own name. */
export function openPlays(files: string, { ready, looked, named, gone }: Told) {
  const worker = newWorker(),
    judges = new Map<string, Judge>()
  let isOver = false
  const close = () => {
    isOver = true
    worker.terminate()
    judges.clear()
  }
  const over = (why: unknown) => {
    if (isOver) return
    close()
    gone(new Fault('cant-listen', why))
  }
  worker.addEventListener('error', ({ message }) => over(message))
  worker.addEventListener('message', ({ data }: MessageEvent<SoundNews>) => {
    if (isOver) return
    if (data.now === 'ready') return ready?.()
    if (data.now === 'broken') return over(data.why)
    const judge = judges.get(data.of)
    if (!judge) return
    const what = judge.hear(data.look)
    looked(data.of, judge)
    if (what) named(data.of, what)
  })
  worker.postMessage({ files, everyMs: PLAYS.everyMs, all: false } satisfies SoundOrder)
  return {
    hear(of: string, sound: Float32Array) {
      if (isOver) return
      if (!judges.has(of)) judges.set(of, newJudge())
      worker.postMessage({ sound, end: performance.now(), of } satisfies SoundOrder, [sound.buffer as ArrayBuffer])
    },
    judge: (of: string) => judges.get(of),
    forget(of: string) {
      if (judges.delete(of) && !isOver) worker.postMessage({ over: of } satisfies SoundOrder)
    },
    close,
  }
}
export type Plays = ReturnType<typeof openPlays>

/* ---------- a tab, or a file ---------- */

/** What was heard of it. The words of a song are written down too, so everything waits here until it's sure that somebody talks. Then the first words come as well. */
export function newSieve(give: Pick<EarOptions, 'hears'>) {
  const waits = new Map<string, { it: Hearing; at: number }>(),
    /** They've seen the beginning of it, so they see its end. */ shown = new Set<string>()
  let isOpen = false
  const pass = (it: Hearing) => {
    if (it.isFinal) shown.delete(it.id)
    else shown.add(it.id)
    give.hears(it)
  }
  return {
    hears(it: Hearing, at: number) {
      if (isOpen || shown.has(it.id)) pass(it)
      else waits.set(it.id, { it, at })
    },
    /** Nothing: nobody can tell yet, so nothing is thrown away. */
    talks(is: boolean | undefined, at: number) {
      isOpen = Boolean(is)
      if (is) {
        const all = [...waits.values()]
        waits.clear()
        for (const { it } of all) pass(it)
      } else if (is === false) for (const [id, one] of waits) if (at - one.at > PLAYS.heldMs) waits.delete(id)
    },
  }
}

const ONE = 'it'
/** Whoever writes it down only gets through while somebody talks in it. */
export function onlyTalk(files: string, sound: GivesSound) {
  const opened = Promise.withResolvers<void>()
  let isReady = false,
    /** They want it all the same, or it can't be told here. */ isAll = false,
    sieve: ReturnType<typeof newSieve> | undefined
  const all = () => {
      isAll = true
      opened.resolve()
      look()
    },
    plays = openPlays(files, {
      ready: () => {
        isReady = true
        opened.resolve()
      },
      looked: () => look(),
      named: () => {},
      gone: (why) => {
        console.error('Can’t tell if somebody talks in it.', why)
        all()
      },
    })
  const stops = sound((piece) => plays.hear(ONE, piece), all)
  const talks = (at: number) => (isAll ? true : isReady ? Boolean(plays.judge(ONE)?.talks(at)) : undefined)
  function look() {
    const at = performance.now()
    sieve?.talks(talks(at), at)
  }
  return {
    through:
      (opens: (options: EarOptions) => Ear) =>
      (options: EarOptions): Ear => {
        const mine = (sieve = newSieve(options))
        return opens({
          ...options,
          hears: (it) => {
            mine.hears(it, performance.now())
            look()
          },
          sound: (is) => options.sound(is && Boolean(talks(performance.now()))),
        })
      },
    look,
    all,
    /** From now on it can tell, or it never will. */
    ready: opened.promise,
    /** Why there are no words yet. */
    get quiet(): 'silent' | 'nobody' | undefined {
      const at = performance.now()
      if (!isReady || isAll || talks(at)) return undefined
      return (plays.judge(ONE)?.silentFor(at) ?? Infinity) > PLAYS.saysSoAfterMs ? 'silent' : 'nobody'
    },
    close() {
      stops()
      plays.close()
    },
  }
}

const LOOK_WITHIN_MS = 10_000
const nobody = () => {}
/** All of it is here already, so it's looked through as fast as this device can. Nothing: this device can't tell. */
export async function talksIn(files: string, sound: Float32Array, gone?: AbortSignal): Promise<boolean | undefined> {
  const step = (RATE * PLAYS.everyMs) / 1_000
  if (sound.length < SOUND_SAMPLES + step) return undefined
  const worker = newWorker(),
    judge = newJudge()
  let hears: (news: SoundNews | undefined) => void = nobody
  worker.addEventListener('message', ({ data }: MessageEvent<SoundNews>) => hears(data))
  worker.addEventListener('error', () => hears(undefined))
  const after = (order: SoundOrder) =>
    new Promise<SoundNews | undefined>((come) => {
      const late = setTimeout(come, LOOK_WITHIN_MS, undefined)
      hears = (news) => {
        clearTimeout(late)
        come(news)
      }
      worker.postMessage(order)
    })
  try {
    if ((await after({ files, everyMs: PLAYS.everyMs, all: true }))?.now !== 'ready') return undefined
    for (let from = 0; from + step <= sound.length; from += step) {
      if (gone?.aborted) return undefined
      const end = ((from + step) / RATE) * 1_000,
        order: SoundOrder = { sound: sound.slice(from, from + step), end }
      // It looks at a whole second, so before that there's nothing to wait for.
      if (from + step < SOUND_SAMPLES) {
        worker.postMessage(order)
        continue
      }
      const news = await after(order)
      if (news?.now !== 'look') return undefined
      judge.hear(news.look)
      if (judge.talks(end)) return true
    }
    return false
  } finally {
    worker.terminate()
  }
}
