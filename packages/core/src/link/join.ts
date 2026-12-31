// Straight from one to the other, for pictures and sound: nothing of it comes past us. One of the two always begins, so they never both do.
import type { IceServers } from '../signing/contract.ts'
import { LINK } from './numbers.ts'
import type { Joining } from './says.ts'

export type Tracks = { audio?: MediaStreamTrack | undefined; video?: MediaStreamTrack | undefined }
type Options = {
  begins: boolean
  ways: () => Promise<IceServers>
  say: (it: Joining) => void
  bitsASecond: number
  /** What comes from the other one. Nothing, while the way there is broken. */
  changed: (stream: MediaStream | undefined) => void
}
export type Way = ReturnType<typeof joinWith>

export function joinWith({ begins, ways, say, bitsASecond, changed }: Options) {
  type Going = { id: string; peer: RTCPeerConnection; isTold: boolean; found: RTCIceCandidateInit[]; stop: () => void }
  let now: Going | undefined,
    mine: Tracks = {},
    isOver = false,
    tries = 0,
    again: ReturnType<typeof setTimeout> | undefined,
    inTurn = Promise.resolve()
  const senders = ({ peer }: Going) =>
    Object.fromEntries(peer.getTransceivers().map(({ sender, receiver }) => [receiver.track.kind, sender])) as {
      audio?: RTCRtpSender
      video?: RTCRtpSender
    }
  const put = async (it: Going) => {
    const { audio, video } = senders(it)
    await Promise.all([audio?.replaceTrack(mine.audio ?? null), video?.replaceTrack(mine.video ?? null)]).catch(
      () => {},
    )
  }
  async function sharp({ video }: ReturnType<typeof senders>) {
    if (!video) return
    const how = video.getParameters()
    // Fast hands matter more than fine lines.
    how.degradationPreference = 'maintain-framerate'
    for (const one of how.encodings) one.maxBitrate = bitsASecond
    await video.setParameters(how).catch(() => {})
  }

  function make(id: string, iceServers: IceServers): Going {
    now?.stop()
    const peer = new RTCPeerConnection({ iceServers: iceServers as RTCIceServer[], bundlePolicy: 'max-bundle' })
    const late = setTimeout(() => broke(), LINK.joinsWithinMs)
    let mends: ReturnType<typeof setTimeout> | undefined
    const it: Going = {
      id,
      peer,
      isTold: false,
      found: [],
      stop() {
        clearTimeout(late)
        clearTimeout(mends)
        peer.close()
        if (now === it) {
          now = undefined
          changed(undefined)
        }
      },
    }
    const broke = () => {
      if (now !== it) return
      it.stop()
      if (isOver) return
      again = setTimeout(
        () => {
          if (begins) void offer()
          else say({ again: true })
        },
        Math.min(LINK.joinsAgainMostMs, LINK.joinsAgainMs * 2 ** tries++),
      )
    }
    peer.addEventListener('connectionstatechange', () => {
      clearTimeout(mends)
      if (peer.connectionState === 'connected') {
        clearTimeout(late)
        tries = 0
        if (now === it) changed(new MediaStream(peer.getTransceivers().map(({ receiver }) => receiver.track)))
      }
      if (peer.connectionState === 'failed') broke()
      if (peer.connectionState === 'disconnected') mends = setTimeout(broke, LINK.mendsWithinMs)
    })
    // One that's sent before the description it belongs to is thrown away on the other side.
    peer.addEventListener('icecandidate', ({ candidate }) => {
      if (!candidate) return
      if (it.isTold) say({ id, found: candidate.toJSON() as { candidate: string } })
      else it.found.push(candidate.toJSON())
    })
    now = it
    return it
  }
  const told = (it: Going, what: Joining) => {
    say(what)
    it.isTold = true
    for (const found of it.found.splice(0)) say({ id: it.id, found: found as { candidate: string } })
  }

  async function offer() {
    clearTimeout(again)
    const iceServers = await ways().catch(() => [])
    if (isOver) return
    const it = make(crypto.randomUUID(), iceServers)
    try {
      for (const kind of ['audio', 'video'] as const) it.peer.addTransceiver(kind, { direction: 'sendrecv' })
      await put(it)
      await it.peer.setLocalDescription()
      if (now === it) told(it, { id: it.id, offer: it.peer.localDescription!.sdp })
    } catch {
      it.stop()
    }
  }
  async function hear(it: Joining) {
    if (isOver) return
    if ('again' in it) {
      if (begins) await offer()
      return
    }
    if ('offer' in it) {
      if (begins) return
      clearTimeout(again)
      const its = make(it.id, await ways().catch(() => []))
      await its.peer.setRemoteDescription({ type: 'offer', sdp: it.offer })
      for (const one of its.peer.getTransceivers()) one.direction = 'sendrecv'
      await put(its)
      await its.peer.setLocalDescription()
      if (now !== its) return
      told(its, { id: it.id, answer: its.peer.localDescription!.sdp })
      return sharp(senders(its))
    }
    if (it.id !== now?.id) return
    if ('answer' in it) {
      await now.peer.setRemoteDescription({ type: 'answer', sdp: it.answer })
      return sharp(senders(now))
    }
    await now.peer.addIceCandidate(it.found as RTCIceCandidateInit)
  }
  if (begins) void offer()
  return {
    /** One after the other: an address that comes with the answer can't be used before it. */
    take(it: Joining) {
      inTurn = inTurn.then(() => hear(it)).catch(() => {})
    },
    sends(tracks: Tracks) {
      mine = tracks
      if (now) void put(now)
    },
    close() {
      isOver = true
      clearTimeout(again)
      now?.stop()
    },
  }
}
