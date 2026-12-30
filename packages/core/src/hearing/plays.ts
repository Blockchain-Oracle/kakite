// What this computer plays: does somebody talk in it? A song isn't written down and nothing comes up for it. No sound is kept, and none leaves the device.
import { Fault } from '../faults.ts'
import type { SoundLook } from './known-sounds.ts'
import { PLAYS } from './numbers.ts'
import type { Named } from './sounds.ts'
import type { SoundNews, SoundOrder } from './sounds.worker.ts'

/** What was found out about one of them so far. */
export function newJudge() {
  const last: number[] = []
  let talkedAt = -Infinity, since: number | undefined, heardAt = -Infinity
  const said = new Map<Named, number>()
  return {
    /** A small word for it, the first time in a while. */
    hear({ at, talk, music, named }: Pick<SoundLook, 'at' | 'talk' | 'music' | 'named'>): Named | undefined {
      heardAt = at
      last.push(talk)
      if (last.length > PLAYS.looks) last.shift()
      const isOn = at - talkedAt < PLAYS.restsMs
      if (!isOn) since = undefined
      if (isOn ? talk >= PLAYS.goesOn : last.length === PLAYS.looks && last.reduce((sum, one) => sum + one, 0) / PLAYS.looks >= PLAYS.talks) { talkedAt = at; since ??= at }
      if (!named || isOn || talk >= PLAYS.without || music >= PLAYS.without || at - (said.get(named) ?? -Infinity) < PLAYS.namedAgainMs) return undefined
      said.set(named, at)
      return named
    },
    /** Somebody talks in it, or did a moment ago. */
    talks: (at: number) => at - talkedAt < PLAYS.restsMs,
    /** For how long now, with short pauses in it. */
    talkedFor: (at: number) => (since === undefined || at - talkedAt >= PLAYS.restsMs ? 0 : at - since),
    /** Nothing at all could be heard for so long. */
    silentFor: (at: number) => at - heardAt,
  }
}
export type Judge = ReturnType<typeof newJudge>

type Told = {
  /** Another look, so something about it may have changed. */
  looked: (of: string, judge: Judge) => void
  named: (of: string, what: Named) => void
  gone: (why: Fault) => void
}
/** Several sounds at once, each by its own name. */
export function openPlays(files: string, { looked, named, gone }: Told) {
  const worker = new Worker(new URL('./sounds.worker.ts', import.meta.url), { type: 'module', name: 'sounds' }), judges = new Map<string, Judge>()
  let isOver = false
  const close = () => { isOver = true; worker.terminate(); judges.clear() }
  const over = (why: unknown) => { if (isOver) return; close(); gone(new Fault('cant-listen', why)) }
  worker.addEventListener('error', ({ message }) => over(message))
  worker.addEventListener('message', ({ data }: MessageEvent<SoundNews>) => {
    if (isOver || data.now === 'ready') return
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
    forget(of: string) { if (judges.delete(of) && !isOver) worker.postMessage({ over: of } satisfies SoundOrder) },
    close,
  }
}
export type Plays = ReturnType<typeof openPlays>
