// The picture as the line gets it. Usually that's what the camera sees right now.
//
// But a line takes seconds to be ready, and people start signing at once. Those first pictures are held here, and played to the line
// late, at the speed they were signed. The time between two sentences is left out, so it catches up by itself.
import { Fault } from '../faults.ts'
import { CAME_UP_WITHIN_MS, HELD_AROUND_MS, HELD_QUALITY } from './numbers.ts'
import type { Picture } from './picture.ts'

type Held = { at: number; picture: Promise<Blob | null> }
type Stretch = { from: number; to?: number }
export type Sent = ReturnType<typeof openSent>

export function openSent(picture: Picture, handsOnly = false) {
  const canvas = Object.assign(document.createElement('canvas'), picture.size),
    pen = canvas.getContext('2d', { alpha: false })
  const [track] = canvas.captureStream(0).getVideoTracks() as [CanvasCaptureMediaStreamTrack?]
  if (!pen || !track) throw new Fault('cant-film')

  let how: 'early' | 'late' | 'live' = 'early',
    held: Held[] = [],
    over = false,
    isWatched = false
  const isOver = () => over,
    stretches: Stretch[] = []
  /** When each picture was really taken. The ones that only woke the line up aren't here. */
  const sent: number[] = []
  let waits: { when: number; done: () => void }[] = []

  const send = (from: CanvasImageSource, at: number) => {
    pen.drawImage(from, 0, 0)
    track.requestFrame()
    sent.push(at)
    tell()
  }
  const tell = () => {
    const last = held.length || how !== 'live' ? (sent.at(-1) ?? -Infinity) : Infinity
    waits = waits.filter(({ when, done }) => {
      if (when > last) return true
      done()
      return false
    })
  }
  const isSigning = (at: number) =>
    stretches.some(({ from, to = Infinity }) => at >= from - HELD_AROUND_MS && at <= to + HELD_AROUND_MS)

  let keepFrom = -Infinity
  const stop = picture.painted((at) => {
    if (how === 'live') {
      if (!handsOnly || isSigning(at)) send(picture.canvas, at)
      return
    }
    // While connecting, signed pictures are held locally for one playback.
    // A session can take longer to start than the entire first sentence.
    if (at < keepFrom) return
    if (isWatched && !stretches.length) held = held.filter((one) => one.at > at - HELD_AROUND_MS - CAME_UP_WITHIN_MS)
    held.push({
      at,
      picture: new Promise((done) => {
        picture.canvas.toBlob(done, 'image/jpeg', HELD_QUALITY)
      }),
    })
  })

  let generation = 0,
    connected = false
  async function playLate(round: number) {
    let before: number | undefined,
      drawn = performance.now()
    for (let next = held.shift(); next && !isOver(); next = held.shift()) {
      if (!isSigning(next.at)) {
        before = undefined
        continue
      }
      const file = await next.picture,
        seen = file && (await createImageBitmap(file).catch(() => undefined))
      const wait = before === undefined ? 0 : next.at - before - (performance.now() - drawn)
      if (wait > 0)
        await new Promise((done) => {
          setTimeout(done, wait)
        })
      drawn = performance.now()
      if (over || generation !== round) {
        seen?.close()
        return
      }
      if (seen) {
        send(seen, next.at)
        seen.close()
      }
      before = next.at
    }
    how = 'live'
    tell()
  }

  // In a conversation the line can be ready before hand detection.
  // Keep pre-roll until both the encoder and the first sign are ready.
  const playWhenReady = () => {
    if (over || !connected || how !== 'early' || !stretches.length) return
    how = 'late'
    void playLate(generation)
  }
  return {
    track: track as MediaStreamTrack,
    // Negotiating the encoder must not depend on a still-open camera.
    // These blank frames do not enter the pre-roll count or the film.
    prime() {
      if (over || how !== 'early') return
      pen.clearRect(0, 0, canvas.width, canvas.height)
      track.requestFrame()
    },
    // Forget any pre-roll from before a signer was identified.
    from(at: number) {
      keepFrom = at
      held = held.filter((one) => one.at >= at)
    },
    /** The line is up. */
    ready() {
      connected = true
      playWhenReady()
    },
    /** Another line is on its way, and it has seen none of this. So pictures are held for it, like for the first. */
    again() {
      generation++
      connected = false
      how = 'early'
      held = []
      sent.length = 0
      stretches.length = 0
    },
    /** Hands are looked for, and there were none yet. Until then any picture could be signing. */
    watched() {
      isWatched = true
    },
    signing(from: number) {
      stretches.push({ from })
      playWhenReady()
    },
    still(to: number) {
      const last = stretches.at(-1)
      if (last) last.to = to
    },
    /** How many pictures from this moment on the line already has, and how far it is. */
    since: (when: number) => sent.length - (sent.findLastIndex((at) => at < when) + 1),
    get count() {
      return sent.length
    },
    get at() {
      return sent.at(-1) ?? performance.now()
    },
    /** Until the line has everything up to this moment. */
    reached: (when: number) =>
      new Promise<void>((done) => {
        waits.push({ when, done })
        tell()
      }),
    close() {
      over = true
      held = []
      stop()
      track.stop()
      for (const { done } of waits) done()
      waits = []
    },
  }
}
