// One open line for a whole call. It hears what is said, has the avatar sign it if they want, and reads their own
// signing when they answer. So a call takes one of the account's two places, not three, and an answer needn't wait for a line.
import { SHARE_COUNTED_EVERY_MS } from '../constants/calls'
import { DEADLINE_MS } from '../constants/signing'
import { type Failure, SigningError } from '../signing/contract'
import { type Heard, type Line, framesFlowing, framesSent } from '../signing/line'
import { type LiveCall, isReady, prepareLiveCall } from '../signing/live-call'
import type { LiveMessage } from '../signing/live-events'
import { getCallPass, reportCall } from './api'
import type { CallAllowance } from './contract'

export type CallLineOptions = {
  base?: string
  /** Names they taught us, for the reader of speech to spell by. */
  hint?: string
  /** What somebody is saying. Called again with more of it until it's done. */
  onSaid: (said: { id: string; text: string; isDone: boolean }) => void
  /** Which sentence the avatar is on, or none. */
  onSigning: (text?: string) => void
  onAvatar: (stream: MediaStream) => void
  /** Both places are taken. Next in the queue is 1. */
  onQueue: (place: number | null) => void
  onLeft: (left: CallAllowance) => void
  /** The line is gone and won't come back by itself. */
  onLost: (why: Failure) => void
}

export type CallLine = ReturnType<typeof openCallLine>

/** Sign-Speak's own limits for the whole account. They aren't today's share, so nobody is told it starts again tonight. */
const RAN_OUT: Record<string, Failure> = { quota_exceeded: 'no-credit', insufficient_credits: 'no-credit' }

export function openCallLine({ base, hint, onSaid, onSigning, onAvatar, onQueue, onLeft, onLost }: CallLineOptions) {
  const admitted = Promise.withResolvers<void>()
  admitted.promise.catch(() => {})
  let live: LiveCall | undefined
  let id: string | undefined
  let over = false
  let hearingSince: number | undefined
  let heardMs = 0
  let read = 0
  let isSignerOn = false
  let answer: { heard: Heard; started: PromiseWithResolvers<void> } | undefined
  let counting: ReturnType<typeof setInterval> | undefined
  /** Answers they called off. Their words still come, and must not land in the next one. */
  let calledOff = 0

  const lose = (why: Failure) => {
    if (over) return
    answer?.started.reject(new SigningError(why))
    answer?.heard.onLost(new SigningError(why))
    admitted.reject(new SigningError(why))
    void close()
    onLost(why)
  }
  const count = () => {
    if (!id) return
    const heard = (heardMs + (hearingSince === undefined ? 0 : performance.now() - hearingSince)) / 1_000
    void reportCall({ id, base, heard, read }).then(onLeft, () => {}) // The next one carries it all again.
  }

  const onMessage = (message: LiveMessage) => {
    if (isReady(message)) {
      // She starts out on. Off means nothing is signed and nothing is billed.
      if (!isSignerOn) live?.interpret(false)
      admitted.resolve()
    }
    if (message.type === 'session.waiting') onQueue(message.queue_position)
    if (message.type === 'asr.transcript.delta') onSaid({ id: message.item_id, text: message.text, isDone: false })
    if (message.type === 'asr.transcript.done') onSaid({ id: message.item_id, text: message.text, isDone: true })
    if (message.type === 'slg.render.started') onSigning(message.text)
    if (message.type === 'slg.render.done') onSigning()
    if (message.type === 'slr.started') answer?.started.resolve()
    if (message.type === 'slr.transcript.done') {
      if (calledOff > 0) calledOff--
      else answer?.heard.onWords({ text: message.text, confidence: message.confidence, segments: message.segments })
    }
    if (message.type === 'usage.update') read = message.usage.input_seconds
    if (message.type === 'error' && message.fatal) lose(RAN_OUT[message.error.code] ?? 'offline')
    if (message.type === 'session.ended') lose('offline')
  }

  const run = async () => {
    const pass = await getCallPass({ base, hint })
    if (over) return
    id = pass.id
    onLeft({ left: pass.left, hearing: pass.hearing })
    live = prepareLiveCall({ pass, avatar: true, onMessage, onAvatar, onLost: () => lose('offline') })
    await live.connect()
  }
  run().catch((error: unknown) => lose(error instanceof SigningError ? error.failure : 'offline'))

  /** A page that's closing still says what it used. */
  const onLeave = () => count()
  addEventListener('pagehide', onLeave)

  async function close() {
    if (over) return
    over = true
    if (hearingSince !== undefined) heardMs += performance.now() - hearingSince
    hearingSince = undefined
    clearInterval(counting)
    removeEventListener('pagehide', onLeave)
    count()
    await live?.hangUp()
  }

  return {
    /** Resolves once it's our turn. */
    admitted: admitted.promise,
    close,
    hear: async (sound: MediaStreamTrack) => {
      await admitted.promise
      await live?.hear(sound)
      hearingSince ??= performance.now()
      counting ??= setInterval(count, SHARE_COUNTED_EVERY_MS)
    },
    /** Off while our own voice is in the room. */
    listen: (isOn: boolean) => live?.listen(isOn),
    interpret: (isOn: boolean) => {
      isSignerOn = isOn
      live?.interpret(isOn)
    },
    /** For one answer. The line stays open afterwards. */
    lend: (): Line | undefined => {
      if (over || !live || hearingSince === undefined) return undefined
      const call = live
      let isDone = false
      let isReading = false
      let mine: typeof answer
      return {
        connect: async () => {},
        open: async (camera, heard) => {
          mine = answer = { heard, started: Promise.withResolvers<void>() }
          mine.started.promise.catch(() => {})
          const before = await framesSent(call)
          await call.show(camera)
          await framesFlowing(call, () => isDone, before)
          if (isDone) return
          call.start()
          isReading = true
          await Promise.race([
            mine.started.promise,
            new Promise<never>((_, reject) => {
              setTimeout(() => reject(new SigningError('too-slow')), DEADLINE_MS.ready)
            }),
          ])
        },
        finish: () => {
          if (isReading) call.stop()
          isReading = false
        },
        close: () => {
          if (isDone) return
          isDone = true
          if (isReading) {
            call.stop()
            calledOff++
          }
          if (answer === mine) answer = undefined
          void call.show(null).catch(() => {})
        },
      }
    },
  }
}
