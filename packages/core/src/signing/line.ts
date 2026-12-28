// The live line for one turn. A sentence is closed at its small pause, its words come, and only then the next one starts:
// started any earlier, Sign-Speak drops what it was still reading. The pictures of the meantime are already there, so nothing is missed.
import { asFault, Fault } from '../faults.ts'
import { openCall, type Call, type Said } from './call.ts'
import type { Left, LineNews, LinePass } from './contract.ts'
import { LINE_HELD_BACK, LINE_READY_WITHIN_MS, PICTURES_BEFORE, STILL_HERE_EVERY_MS, WORDS_WITHIN_MS } from './numbers.ts'
import type { Sent } from './sent.ts'
import { heldBack } from './speed.ts'

export type LineServer = { openLine: () => Promise<LinePass>; lineNews: (id: string, news: LineNews) => Promise<Left> }
type Options = { server: LineServer; sent: Sent; ready: () => void; lost: (why: Fault) => void; left: (seconds: number) => void; slow: (slow: boolean) => void }
export type Line = ReturnType<typeof openLine>

const PICTURES_FLOW = 5, LOOK_AGAIN_MS = 40
const isIn = (said: Said) => said.type === 'session.admitted' || (said.type === 'session.created' && said.session.status === 'active')

export function openLine({ server, sent, ready, lost, left, slow }: Options) {
  let over = false, call: Call | undefined, pass: LinePass | undefined, name: string | undefined, readyAt: number | undefined
  let words: PromiseWithResolvers<string> | undefined
  /** When it started reading, and how much it had read before. */
  let reading: number | undefined, read = 0, billed = 0
  const admitted = Promise.withResolvers<void>(), up = Promise.withResolvers<void>()
  admitted.promise.catch(() => {})
  up.promise.catch(() => {})
  const seconds = () => Math.max(billed, read + (reading === undefined ? 0 : (performance.now() - reading) / 1_000))

  function close(why?: Fault) {
    if (over) return
    over = true
    clearInterval(beat)
    clearTimeout(tooLate)
    if (reading !== undefined) { read = seconds(); reading = undefined }
    const gone = why ?? new Fault('sign-speak-down')
    admitted.reject(gone)
    up.reject(gone)
    words?.reject(gone)
    void call?.hangUp()
    if (pass) void server.lineNews(pass.id, { now: 'over', seconds: seconds() }).catch(() => {}) // Then our server hears nothing more, and settles it itself.
    if (why) lost(why)
  }

  const said = (one: Said) => {
    if (isIn(one)) admitted.resolve()
    if (one.type === 'usage.update') billed = Math.max(billed, one.usage.input_seconds)
    if (one.type === 'slr.transcript.done') { words?.resolve(one.text.trim()); words = undefined }
    // Nobody signs to a queue. The film is read instead.
    if (one.type === 'session.waiting') close(new Fault('places-taken'))
    if (one.type === 'error' && one.fatal) close(new Fault('sign-speak-down'))
  }

  const beat = setInterval(async () => {
    if (!pass || !name) return
    void server.lineNews(pass.id, { now: 'here', seconds: seconds(), call: name }).then((now) => { if (!over) left(now.left) }, (error) => { if (asFault(error).code === 'places-taken') close(new Fault('places-taken')) })
    if (call && readyAt && performance.now() - readyAt > LINE_HELD_BACK.notBeforeMs) await isHeldBack(call).then((is) => { if (is !== undefined && !over) { heldBack(is); slow(is) } }, () => {})
  }, STILL_HERE_EVERY_MS)

  const tooLate = setTimeout(() => close(new Fault('sign-speak-down')), LINE_READY_WITHIN_MS)

  async function open() {
    pass = await server.openLine()
    if (over) { void server.lineNews(pass.id, { now: 'over', seconds: 0 }).catch(() => {}); return }
    left(pass.left)
    call = openCall({ pass, said, lost: () => close(new Fault(navigator.onLine ? 'sign-speak-down' : 'no-internet')) })
    await call.show(sent.track)
    name = await call.connect()
    await admitted.promise
    await flowing(call, () => over)
    if (over) return
    clearTimeout(tooLate)
    readyAt = performance.now()
    sent.ready()
    up.resolve()
    ready()
  }
  open().catch((error: unknown) => close(asFault(error)))

  let turn = Promise.resolve()
  return {
    /** Reads from `from` until `end` says it's over. It waits for the line, and for the words of the one before. */
    sentence(from: number) {
      const ended = Promise.withResolvers<number>()
      const got = turn.then(async () => {
        await up.promise
        await sent.reached(from)
        if (over || !call) throw new Fault('sign-speak-down')
        const mine = (words = Promise.withResolvers<string>())
        mine.promise.catch(() => {})
        call.start(Math.min(sent.since(from) + PICTURES_BEFORE, sent.count))
        reading = performance.now() - Math.max(0, sent.at - from)
        await Promise.race([ended.promise.then(sent.reached), mine.promise])
        call.stop()
        read = seconds()
        reading = undefined
        const late = setTimeout(() => close(new Fault('sign-speak-down')), WORDS_WITHIN_MS)
        return mine.promise.finally(() => clearTimeout(late))
      })
      turn = got.then(() => {}, () => {})
      return { end: (to: number) => ended.resolve(to), words: got }
    },
    close: () => close(),
  }
}

async function outgoing(call: Call) {
  return [...(await call.stats()).values()].find((one) => one.type === 'outbound-rtp' && one.kind === 'video') as (RTCOutboundRtpStreamStats & { targetBitrate?: number }) | undefined
}
/** Nothing, when this browser doesn't tell. */
const isHeldBack = async (call: Call) => { const { targetBitrate: aims } = (await outgoing(call)) ?? {}; return aims === undefined ? undefined : aims < LINE_HELD_BACK.bitsASecond }

/** Until the picture is really on its way. */
async function flowing(call: Call, isOver: () => boolean) {
  while (!isOver() && ((await outgoing(call))?.framesEncoded ?? 0) <= PICTURES_FLOW) await new Promise((done) => { setTimeout(done, LOOK_AGAIN_MS) })
}
