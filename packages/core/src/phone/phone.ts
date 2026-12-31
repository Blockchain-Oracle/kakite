// The phone's end. It's the computer's camera from here until `close`, and its own camera is on only while the computer looks.
import { asFault, type Fault } from '../faults.ts'
import { openHere, type Camera } from '../signing/camera.ts'
import { DISCONNECTED_MS, PHONE } from '../signing/numbers.ts'
import { meet } from './meet.ts'
import { ComputerSays, readAs, type PhoneSays, type PhoneWay, type Said } from './says.ts'

export type CameraNow = {
  state: 'looking' | 'ready'
  /** The camera is on, and this is what it sees. */
  picture?: MediaStream
  /** What the computer calls itself. */
  computer?: string
  /** This phone won't promise to keep its screen on. */
  sleeps: boolean
}
type Options = {
  room: string
  phone: string
  way: () => Promise<PhoneWay>
  changed: (now: CameraNow) => void
  /** It can't go on. */ lost: (why: Fault | 'taken') => void
}
type Joined = { id: string; line: RTCPeerConnection; sender: RTCRtpSender; channel?: RTCDataChannel }

export function beCamera({ room, phone, way, changed, lost }: Options) {
  let over = false,
    now: CameraNow = { state: 'looking', sleeps: false },
    joined: Joined | undefined
  let camera: Camera | undefined, stopWatching: (() => void) | undefined
  /** On from the start, so you see where to stand it. After that the computer says. */
  let wanted = true
  const set = (change: Partial<CameraNow>) => {
    now = { ...now, ...change }
    changed(now)
  }

  const says = (): PhoneSays['camera'] => (document.hidden || camera?.track.muted ? 'away' : camera ? 'on' : 'off')
  const tell = () => {
    if (joined?.channel?.readyState === 'open')
      joined.channel.send(JSON.stringify({ camera: says() } satisfies PhoneSays))
  }
  const telling = setInterval(tell, PHONE.hereEveryMs)

  function shut() {
    stopWatching?.()
    camera?.close()
    camera = stopWatching = undefined
    const { picture: _, ...rest } = now
    now = rest
    changed(now)
  }
  /** Turns the camera on or off, whichever it should be by now. One at a time, or a phone opens it twice. */
  const settle = () => {
    steps = steps
      .then(async () => {
        const on = wanted && !over && !document.hidden
        if (on && !camera) {
          const mine = await openHere()
          if (over) return mine.close()
          const { track } = (camera = mine),
            stop = mine.gone(() => {
              shut()
              void settle()
            })
          track.addEventListener('mute', tell)
          track.addEventListener('unmute', tell)
          stopWatching = () => {
            stop()
            track.removeEventListener('mute', tell)
            track.removeEventListener('unmute', tell)
          }
          set({ picture: new MediaStream([track]) })
        }
        if (!on && camera) shut()
        await joined?.sender.replaceTrack(camera?.track ?? null)
        tell()
      })
      .catch((error: unknown) => {
        if (!over) {
          close()
          lost(asFault(error))
        }
      })
    return steps
  }
  let steps = Promise.resolve()

  const line = meet({
    open: async () => ({ ...(await way()), joins: { as: 'phone', room } }),
    here: () => {},
    heard: (said) => {
      inTurn = inTurn.then(() => hear(said)).catch(() => {})
    },
    taken: () => {
      close()
      lost('taken')
    },
  })
  let inTurn = Promise.resolve()

  async function hear(said: Exclude<Said, { here: boolean }>) {
    if (over) return
    if ('offer' in said) return answer(said)
    if ('found' in said && said.id === joined?.id) await joined.line.addIceCandidate(said.found as RTCIceCandidateInit)
  }

  /** The newest offer is the one that counts. */
  async function answer({ id, offer, iceServers, computer }: Extract<Said, { offer: string }>) {
    joined?.line.close()
    const peer = new RTCPeerConnection({ iceServers: iceServers as RTCIceServer[], bundlePolicy: 'max-bundle' })
    let silent: ReturnType<typeof setTimeout> | undefined
    const gone = () => {
      clearTimeout(silent)
      if (joined?.line !== peer) return
      peer.close()
      joined = undefined
      // Nobody looks any more, so the camera goes off.
      wanted = false
      set({ state: 'looking' })
      void settle()
    }
    peer.addEventListener('connectionstatechange', () => {
      clearTimeout(silent)
      if (peer.connectionState === 'failed') gone()
      if (peer.connectionState === 'disconnected') silent = setTimeout(gone, DISCONNECTED_MS)
    })
    peer.addEventListener('icecandidate', ({ candidate }) => {
      if (candidate) line.say({ id, found: candidate.toJSON() as { candidate: string } })
    })
    peer.addEventListener('datachannel', ({ channel }) => {
      if (joined?.line !== peer) return
      joined.channel = channel
      channel.addEventListener('close', gone)
      channel.addEventListener('message', ({ data }) => {
        const asked = readAs(ComputerSays, data)
        if (asked) {
          wanted = asked.want
          void settle()
        }
      })
      set({ state: 'ready', computer })
      tell()
    })
    await peer.setRemoteDescription({ type: 'offer', sdp: offer })
    const [video] = peer.getTransceivers()
    if (!video) return peer.close()
    video.direction = 'sendonly'
    joined = { id, line: peer, sender: video.sender }
    await settle()
    await peer.setLocalDescription()
    await lookSharp(video.sender)
    line.say({ id, answer: peer.localDescription!.sdp, phone })
  }

  const seen = () => {
    void settle()
    void stayAwake()
  }
  document.addEventListener('visibilitychange', seen)
  let awake: WakeLockSentinel | undefined
  /** The phone lets go of it by itself whenever the page is hidden. */
  async function stayAwake() {
    if (over || document.hidden) return
    try {
      awake = await navigator.wakeLock.request('screen')
      set({ sleeps: false })
    } catch {
      set({ sleeps: true })
    }
    if (over) void awake?.release()
  }
  void stayAwake()
  void settle()

  function close() {
    if (over) return
    over = true
    clearInterval(telling)
    document.removeEventListener('visibilitychange', seen)
    void awake?.release().catch(() => {})
    line.close()
    joined?.line.close()
    joined = undefined
    shut()
  }
  return { close }
}

/** Fast hands need more than a video call does. */
async function lookSharp(sender: RTCRtpSender) {
  const how = sender.getParameters()
  for (const one of how.encodings) one.maxBitrate = PHONE.bitsASecond
  await sender.setParameters(how).catch(() => {})
}
