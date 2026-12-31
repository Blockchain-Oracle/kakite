// Reading one turn over a live place. A sentence is closed at its small pause, its words come, and only then the next one starts:
// started any earlier, Sign-Speak drops what it was still reading. The pictures of the meantime are already there, so nothing is missed.
import { asFault, Fault } from '../faults.ts'
import type { Signer } from '../ways.ts'
import type { Call } from './call.ts'
import { PICTURES_BEFORE, PICTURES_FLOW_WITHIN_MS, WORDS_WITHIN_MS } from './numbers.ts'
import { outgoing, takePlace, type LineServer } from './place.ts'
import type { Sent } from './sent.ts'

type Options = {
  server: LineServer
  signer: Signer
  /** What they sign gets an answer in signs, so the signer is kept ready. */ isAnswered: boolean
  sent: Sent
  ready: () => void
  lost: (why: Fault) => void
  left: (seconds: number) => void
  slow: (slow: boolean) => void
}
export type Line = ReturnType<typeof openLine>

const PICTURES_FLOW = 5,
  LOOK_AGAIN_MS = 40

export function openLine({ server, signer, isAnswered, sent, ready, lost, left, slow }: Options) {
  let over = false,
    words: PromiseWithResolvers<string> | undefined,
    call: Call | undefined
  const up = Promise.withResolvers<Call>()
  up.promise.catch(() => {})
  const place = takePlace(server, signer)

  /** Nothing more is read. The place may still be there for somebody else. */
  const end = (why: Fault) => {
    if (over) return false
    over = true
    up.reject(why)
    words?.reject(why)
    return true
  }
  const leave = place.use({
    signs: isAnswered,
    left,
    slow,
    lost: (why) => {
      if (end(why)) lost(why)
    },
    said: (one) => {
      if (one.type === 'slr.transcript.done') {
        words?.resolve(one.text.trim())
        words = undefined
      }
    },
  })

  async function open() {
    call = await place.admitted
    if (over) return
    const before = (await outgoing(call))?.framesEncoded ?? 0
    await call.show(sent.track)
    await flowing(call, before, sent, () => over)
    if (over) return
    sent.ready()
    up.resolve(call)
    ready()
  }
  open().catch((error: unknown) => place.close(asFault(error)))

  let turn = Promise.resolve()
  return {
    /** Reads from `from` until `end` says it's over. It waits for the line, and for the words of the one before. */
    sentence(from: number) {
      const ended = Promise.withResolvers<number>()
      const got = turn.then(async () => {
        const reader = await up.promise
        await sent.reached(from)
        if (over) throw new Fault('sign-speak-down')
        const mine = (words = Promise.withResolvers<string>())
        mine.promise.catch(() => {})
        reader.start(Math.min(sent.since(from) + PICTURES_BEFORE, sent.count))
        place.reads(performance.now() - Math.max(0, sent.at - from))
        await Promise.race([ended.promise.then(sent.reached), mine.promise])
        reader.stop()
        place.readUntilNow()
        const late = setTimeout(() => place.close(new Fault('sign-speak-down')), WORDS_WITHIN_MS)
        return mine.promise.finally(() => clearTimeout(late))
      })
      turn = got.then(
        () => {},
        () => {},
      )
      return { end: (to: number) => ended.resolve(to), words: got }
    },
    /** With `forMs` the place stays ready, because an answer is about to be signed. */
    close(forMs = 0) {
      if (!end(new Fault('sign-speak-down'))) return
      void call?.show(null).catch(() => {})
      leave(forMs)
    },
  }
}

/** Until the picture is really on its way. */
async function flowing(call: Call, before: number, sent: Sent, isOver: () => boolean) {
  const until = performance.now() + PICTURES_FLOW_WITHIN_MS
  while (!isOver() && ((await outgoing(call))?.framesEncoded ?? 0) - before <= PICTURES_FLOW) {
    // Then it's in the film, and somebody else can have the place.
    if (performance.now() > until) throw new Fault('sign-speak-down')
    sent.prime()
    await new Promise((done) => {
      setTimeout(done, LOOK_AGAIN_MS)
    })
  }
}
