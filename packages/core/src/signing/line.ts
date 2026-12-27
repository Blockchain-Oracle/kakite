// The live line to Sign-Speak for one turn: got ready early if we can, opened on the press, closed after the words.
import { LINE_KEPT_OPEN_MS, PASS_LIFETIME_S, PASS_MARGIN_S, PREROLL_FRAMES, READING_FPS } from '../constants/signing'
import { getLivePass, reportTurn } from './api'
import { type TurnReport, type Words, SigningError, isFinal } from './contract'
import { type LiveCall, isReady, prepareLiveCall, warmUp } from './live-call'
import type { LiveMessage } from './live-events'

export type Heard = {
  onWords: (words: Words) => void
  /** The line is gone, for good, before the final words. */
  onLost: (why: unknown) => void
}

/** One turn's use of a line, whether it's the turn's own or lent by a call that's going on. */
export type Line = Pick<ReturnType<typeof prepareLine>, 'connect' | 'open' | 'finish' | 'close'>

const FRAMES_BEFORE_START = 5
const LOOK_AGAIN_MS = 30

export function prepareLine(base?: string) {
  const madeAt = Date.now()
  const ready = Promise.withResolvers<void>()
  const started = Promise.withResolvers<void>()
  ready.promise.catch(() => {})
  started.promise.catch(() => {})
  let heard: Heard | undefined
  let over = false
  let hasWords = false
  let lost = false
  let connecting: Promise<void> | undefined
  let startedAt: number | undefined
  let signedFor: number | undefined
  let billed = 0
  let counting: Promise<void> | undefined

  const lose = (why: unknown) => {
    if (over || hasWords) return
    lost = true
    ready.reject(why)
    started.reject(why)
    heard?.onLost(why)
  }
  const onMessage = (message: LiveMessage) => {
    if (isReady(message)) ready.resolve()
    if (message.type === 'slr.started') started.resolve()
    if (message.type === 'usage.update') billed = message.usage.input_seconds
    if (message.type === 'slr.transcript.done') {
      hasWords = true
      heard?.onWords({ text: message.text, confidence: message.confidence, segments: message.segments })
    }
    // Both places are taken. Nobody signs to a queue: the recording gets read instead.
    if (message.type === 'session.waiting') lose(new SigningError('busy'))
    if (message.type === 'error' && message.fatal) lose(new SigningError('unknown'))
  }
  const pass = getLivePass({ base })
  const call = pass.then((granted) =>
    prepareLiveCall({ pass: granted, onMessage, onLost: () => lose(new SigningError('offline')) }),
  )
  call.catch(() => {})
  const count = (report: TurnReport) => pass.then(({ id }) => reportTurn({ id, base, ...report }))
  const stopClock = () => {
    if (startedAt !== undefined) signedFor ??= (performance.now() - startedAt) / 1_000 + PREROLL_FRAMES / READING_FPS
  }
  /** Three seconds of the wait are in here, so it's worth doing before the press. */
  const connect = () => {
    connecting ??= call.then((live) => live.connect())
    connecting.catch(lose)
    return connecting
  }

  return {
    /** A pass runs out, so a line prepared long ago is no use. */
    isFresh: () => !lost && Date.now() - madeAt < (PASS_LIFETIME_S - PASS_MARGIN_S) * 1_000,
    connect,
    /** Resolves once Sign-Speak is really reading. Signs made before this are only in the recording. */
    open: async (camera: MediaStreamTrack, listener: Heard) => {
      heard = listener
      try {
        const live = await call
        if (over) return
        // Taken now and not after, so the limit holds. The answer isn't waited for: only a "no" matters.
        counting = count({ now: 'started' })
        counting.catch((why: unknown) => {
          if (why instanceof SigningError && isFinal(why.failure)) lose(why)
        })
        await connect()
        await live.show(camera)
        await ready.promise
        await framesFlowing(live, () => over)
        live.start()
        startedAt = performance.now()
        await started.promise
      } catch (why) {
        lose(why)
        throw why
      }
    },
    finish: () => {
      stopClock()
      void call.then((live) => live.stop(), () => {})
    },
    close: () => {
      if (over) return
      over = true
      stopClock()
      const seconds = Math.max(billed, signedFor ?? 0)
      counting?.then(() => count({ now: 'ended', seconds })).catch(() => {}) // Then the whole turn stays counted.
      // Whoever is still waiting for it must hear that it isn't coming.
      const gone = new SigningError('too-slow')
      ready.reject(gone)
      started.reject(gone)
      void call.then((live) => live.hangUp(), () => {})
    },
  }
}

let ahead: { line: ReturnType<typeof prepareLine>; base?: string; drop?: ReturnType<typeof setTimeout> } | undefined

/** Does everything that can be done before the press. Only once the camera is allowed: connecting makes newer Macs ask about the network. */
export function prepareAhead(base?: string) {
  if (ahead?.line.isFresh()) return ahead
  ahead?.line.close()
  ahead = { line: prepareLine(base), base }
  void warmUp()
  return ahead
}

/** The press is probably coming: connect now, and let go if it doesn't come. */
export function connectAhead(base?: string) {
  const waiting = prepareAhead(base)
  waiting.line.connect().catch(() => {}) // Whoever takes it hears of it.
  clearTimeout(waiting.drop)
  waiting.drop = setTimeout(() => {
    if (ahead !== waiting) return
    ahead = undefined
    waiting.line.close()
  }, LINE_KEPT_OPEN_MS)
}

export function takeLine(base?: string): Line {
  const ready = ahead
  ahead = undefined
  clearTimeout(ready?.drop)
  if (ready?.base === base && ready?.line.isFresh()) return ready.line
  ready?.line.close()
  return prepareLine(base)
}

export async function framesSent(call: LiveCall) {
  const sent = [...(await call.stats()).values()].find((item) => item.type === 'outbound-rtp' && item.kind === 'video')
  return Number(sent?.framesEncoded ?? 0)
}

/** Waits until the camera's picture is really on its way. `before` is what had been sent by then. */
export async function framesFlowing(call: LiveCall, isOver: () => boolean, before = 0) {
  while (!isOver()) {
    if ((await framesSent(call)) - before > FRAMES_BEFORE_START) return
    await new Promise((resolve) => {
      setTimeout(resolve, LOOK_AGAIN_MS)
    })
  }
}
