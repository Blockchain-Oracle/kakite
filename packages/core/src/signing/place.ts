// One live place at Sign-Speak, and whoever uses it: it reads what you sign, and it signs back, over the same line, also at the same time.
// There are only two of them for everybody. So it's left as soon as nobody needs it, or a little later when an answer is about to be signed.
import { asFault, Fault } from '../faults.ts'
import type { Signer } from '../ways.ts'
import { openCall, type Call, type Said } from './call.ts'
import type { Left, LineNews, LinePass } from './contract.ts'
import { LINE_HELD_BACK, LINE_READY_WITHIN_MS, SIGNER, STILL_HERE_EVERY_MS } from './numbers.ts'
import { heldBack } from './speed.ts'

export type LineServer = {
  openLine: (signer: Signer) => Promise<LinePass>
  lineNews: (id: string, news: LineNews) => Promise<Left>
}
export type SignServer = LineServer & {
  /** One sentence, signed. */ film: (signs: string, signer: Signer, gone: AbortSignal) => Promise<Blob>
}
type User = {
  /** It needs the signer's picture, now or in a moment. */ signs?: boolean
  said: (said: Said) => void
  lost: (why: Fault) => void
  left?: (seconds: number) => void
  slow?: (slow: boolean) => void
}
export type Place = ReturnType<typeof openPlace>

const isIn = (said: Said) =>
  said.type === 'session.admitted' || (said.type === 'session.created' && said.session.status === 'active')

/** The one this page has. Whoever comes next goes on with it. */
let mine: Place | undefined
export function takePlace(server: LineServer, signer: Signer): Place {
  if (mine && !mine.isOver && mine.signer !== signer && !mine.isUsed) mine.close()
  return mine && !mine.isOver ? mine : (mine = openPlace(server, signer))
}

/** Something will be signed in a moment. Getting a place takes 5 seconds, so it's asked for now. */
export const getPlace = (server: LineServer, signer: Signer) =>
  takePlace(server, signer).use({ signs: true, said: () => {}, lost: () => {} })(SIGNER.restsMs)
/** Nothing will be signed after all, so somebody else can have it. */
export const leavePlace = () => {
  if (mine && !mine.isUsed) mine.close()
}

async function playing(track: MediaStreamTrack) {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = new MediaStream([track])
  await video.play()
  return video
}
/** Sign-Speak never signs the same words twice on one line, also when they were stopped halfway, and says nothing about it. One more space makes them other words. */
const otherwise = (words: string, before: number) =>
  !before
    ? words
    : words.includes(' ')
      ? words.replace(' ', ' '.repeat(before + 1))
      : words.replace(/(?=\p{P}*$)/u, ' '.repeat(before))
const since = (from: number | undefined) => (from === undefined ? 0 : (performance.now() - from) / 1_000)

function openPlace(server: LineServer, signer: Signer) {
  let over = false,
    call: Call | undefined,
    pass: LinePass | undefined,
    name: string | undefined,
    readyAt: number | undefined,
    rests: ReturnType<typeof setTimeout> | undefined
  const users = new Set<User>(),
    admitted = Promise.withResolvers<Call>(),
    picture = Promise.withResolvers<HTMLVideoElement>()
  for (const { promise } of [admitted, picture]) (promise as Promise<unknown>).catch(() => {})
  /** Its picture is on from the start. Off, nothing comes over their internet, but on again takes 3 seconds. So it only goes off when nobody will be signed to. */
  let isSeen = true,
    willSign = false
  const see = () => {
    const is = willSign || [...users].some(({ signs }) => signs)
    if (call && readyAt && is !== isSeen) {
      isSeen = is
      call.showSigner(is)
    }
  }
  /** How often each of them was asked for. */
  const asked = new Map<string, number>()
  /** Our own clock for reading and signing back, and what Sign-Speak says it was, both together. Whichever is more. */
  let reading: number | undefined,
    signing: number | undefined,
    spent = 0,
    billed = 0
  const seconds = () => Math.max(billed, spent + since(reading) + since(signing))
  const readUntilNow = () => {
      spent += since(reading)
      reading = undefined
    },
    signedUntilNow = () => {
      spent += since(signing)
      signing = undefined
    }

  function close(why?: Fault) {
    if (over) return
    over = true
    readUntilNow()
    signedUntilNow()
    clearInterval(beat)
    clearTimeout(tooLate)
    clearTimeout(rests)
    const gone = why ?? new Fault('sign-speak-down')
    admitted.reject(gone)
    picture.reject(gone)
    void call?.hangUp()
    void picture.promise.then(
      (video) => {
        video.srcObject = null
      },
      () => {},
    )
    if (pass) void server.lineNews(pass.id, { now: 'over', seconds: seconds() }).catch(() => {}) // Then our server hears nothing more, and settles it itself.
    const last = [...users]
    users.clear()
    for (const { lost } of last) lost(gone)
  }

  const said = (one: Said) => {
    if (isIn(one) && call) {
      clearTimeout(tooLate)
      readyAt = performance.now()
      see()
      admitted.resolve(call)
    }
    if (one.type === 'usage.update') billed = Math.max(billed, one.usage.input_seconds)
    if (one.type === 'slg.render.started') {
      signedUntilNow()
      signing = performance.now()
    }
    if (one.type === 'slg.render.done') signedUntilNow()
    for (const user of users) user.said(one)
    // Nobody waits in a queue with their hands up. The film is read, or made, instead.
    if (one.type === 'session.waiting') close(new Fault('places-taken'))
    if (one.type === 'error' && one.fatal) close(new Fault('sign-speak-down'))
  }

  const beat = setInterval(async () => {
    if (!pass || !name) return
    void server.lineNews(pass.id, { now: 'here', seconds: seconds(), call: name }).then(
      (now) => {
        for (const { left } of users) left?.(now.left)
        // Whoever signs to them finds out why from the film that isn't made any more, and shows the words.
        if (now.left < 1 && ![...users].some(({ left }) => left)) close()
      },
      (error) => {
        if (asFault(error).code === 'places-taken') close(new Fault('places-taken'))
      },
    )
    if (call && readyAt && performance.now() - readyAt > LINE_HELD_BACK.notBeforeMs)
      await isHeldBack(call).then(
        (is) => {
          if (is !== undefined && !over) {
            heldBack(is)
            for (const { slow } of users) slow?.(is)
          }
        },
        () => {},
      )
  }, STILL_HERE_EVERY_MS)
  const tooLate = setTimeout(() => close(new Fault('sign-speak-down')), LINE_READY_WITHIN_MS)

  async function open() {
    pass = await server.openLine(signer)
    if (over) {
      void server.lineNews(pass.id, { now: 'over', seconds: 0 }).catch(() => {})
      return
    }
    for (const { left } of users) left?.(pass.left)
    call = openCall({
      pass,
      said,
      signer: (track) => {
        void playing(track).then(picture.resolve, picture.reject)
      },
      lost: () => close(new Fault(navigator.onLine ? 'sign-speak-down' : 'no-internet')),
    })
    name = await call.connect()
  }
  open().catch((error: unknown) => close(asFault(error)))

  return {
    signer,
    get isOver() {
      return over
    },
    get isUsed() {
      return users.size > 0
    },
    /** Once it's really theirs. */
    admitted: admitted.promise,
    /** The signer, once there's something to see. */
    picture: picture.promise,
    /** What comes back leaves again. With `forMs` it stays ready that long, for whatever comes next. */
    use(user: User) {
      clearTimeout(rests)
      users.add(user)
      willSign ||= Boolean(user.signs)
      see()
      return (forMs = 0) => {
        if (!users.delete(user) || users.size) return
        if (forMs && !over) rests = setTimeout(close, forMs)
        else close()
      }
    },
    /** Comes back under `as`. */
    sign(as: string, words: string) {
      const before = asked.get(words) ?? 0
      asked.set(words, before + 1)
      call?.sign(as, otherwise(words, before))
    },
    /** `from` is when what's read now was signed. */
    reads(from: number) {
      reading = from
    },
    readUntilNow,
    close,
  }
}

export async function outgoing(call: Call) {
  return [...(await call.stats()).values()].find((one) => one.type === 'outbound-rtp' && one.kind === 'video') as
    | (RTCOutboundRtpStreamStats & { targetBitrate?: number })
    | undefined
}
/** Nothing, when this browser doesn't tell. */
const isHeldBack = async (call: Call) => {
  const { targetBitrate: aims, active } = (await outgoing(call)) ?? {}
  return aims === undefined || active === false ? undefined : aims < LINE_HELD_BACK.bitsASecond
}
