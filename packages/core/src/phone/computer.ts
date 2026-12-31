// The computer's end. It finds the phone and keeps the way to it open. The phone's camera goes on only while somebody here signs, checks it, or waits for a wave.
import { Fault } from '../faults.ts'
import { bringCamera, PHONE_CAMERA, type Camera } from '../signing/camera.ts'
import { PHONE } from '../signing/numbers.ts'
import { meet } from './meet.ts'
import { PhoneSays, readAs, type ComputerSays, type ComputerWay, type Said } from './says.ts'

export type PhoneNow = {
  state:
    | 'looking'
    | 'joining'
    | 'ready'
    /** Another window on this computer uses the phone now. */
    | 'elsewhere'
  name?: string
}
type Options = { room: string; computer: string; way: () => Promise<ComputerWay>; changed: (now: PhoneNow) => void }
type Joined = {
  id: string
  line: RTCPeerConnection
  channel: RTCDataChannel
  track: MediaStreamTrack
  camera: PhoneSays['camera'] | undefined
  close: () => void
}

/** As they were when it began: one of them may ask again at once. */
const tellAll = (of: Set<() => void>) => [...of].forEach((one) => one())

export function findPhone({ room, computer, way, changed }: Options) {
  let over = false,
    now: PhoneNow = { state: 'looking' },
    joined: Joined | undefined,
    isHere: boolean | undefined
  let known: { at: number; way: ComputerWay } | undefined, again: ReturnType<typeof setTimeout> | undefined
  /** Everybody here who's looking through it. */
  let looking = 0,
    resting: ReturnType<typeof setTimeout> | undefined
  /** Whoever waits for something to change, and whoever has to know when the picture goes. */
  const waiting = new Set<() => void>(),
    losing = new Set<() => void>()

  const set = (state: PhoneNow['state'], name = now.name) => {
    now = { state, ...(name && { name }) }
    changed(now)
    tellAll(waiting)
  }
  const freshWay = async (forMs: number) => {
    if (!known || Date.now() - known.at > forMs) known = { at: Date.now(), way: await way() }
    return known.way
  }

  const line = meet({
    // The pass for this line is a short one, so it's always a new one.
    open: async () => {
      const { address, pass } = await freshWay(0)
      return { address, joins: { as: 'computer', room, pass } }
    },
    here(other) {
      isHere = other
      tellAll(waiting)
      if (other && !joined) void join()
    },
    heard: (said) => {
      inTurn = inTurn.then(() => hear(said)).catch(() => {})
    },
    taken: () => {
      drop()
      set('elsewhere')
    },
  })
  /** One after the other: an address that comes with the answer can't be used before it. */
  let inTurn = Promise.resolve()

  async function join() {
    clearTimeout(again)
    const id = crypto.randomUUID()
    const { iceServers } = await freshWay(PHONE.wayIsFreshMs).catch(() => ({ iceServers: [] }))
    if (over || joined || !isHere) return
    const peer = new RTCPeerConnection({ iceServers: iceServers as RTCIceServer[], bundlePolicy: 'max-bundle' })
    const channel = peer.createDataChannel('kakite'),
      {
        receiver: { track },
      } = peer.addTransceiver('video', { direction: 'recvonly' })
    const mine: Joined = {
      id,
      line: peer,
      channel,
      track,
      camera: undefined,
      close() {
        clearTimeout(silent)
        clearTimeout(late)
        peer.close()
      },
    }
    joined = mine
    let silent: ReturnType<typeof setTimeout> | undefined
    const gone = () => {
      if (joined === mine) {
        drop()
        set('looking')
        if (isHere) again = setTimeout(() => void join(), PHONE.tryAgainMs)
      }
    }
    const late = setTimeout(gone, PHONE.joinsWithinMs)
    peer.addEventListener('connectionstatechange', () => {
      if (peer.connectionState === 'failed') gone()
    })
    peer.addEventListener('icecandidate', ({ candidate }) => {
      if (candidate) line.say({ id, found: candidate.toJSON() as { candidate: string } })
    })
    channel.addEventListener('close', gone)
    channel.addEventListener('message', ({ data }) => {
      const said = readAs(PhoneSays, data)
      if (!said || joined !== mine) return
      clearTimeout(late)
      clearTimeout(silent)
      silent = setTimeout(gone, PHONE.goneAfterMs)
      const before = mine.camera
      mine.camera = said.camera
      if (before === undefined) {
        set('ready')
        if (looking) want(true)
        else rest()
      }
      if (before === said.camera) return
      if (before === 'on') tellAll(losing)
      tellAll(waiting)
    })
    set('joining')
    try {
      await peer.setLocalDescription()
      line.say({ id, offer: peer.localDescription!.sdp, iceServers, computer })
    } catch {
      gone()
    }
  }

  async function hear(said: Exclude<Said, { here: boolean }>) {
    if (!joined || said.id !== joined.id) return
    if ('answer' in said) {
      now = { ...now, name: said.phone }
      await joined.line.setRemoteDescription({ type: 'answer', sdp: said.answer })
    }
    if ('found' in said) await joined.line.addIceCandidate(said.found as RTCIceCandidateInit)
  }

  function drop() {
    const was = joined
    joined = undefined
    was?.close()
    if (was?.camera === 'on') tellAll(losing)
  }

  const want = (is: boolean) => {
    clearTimeout(resting)
    if (joined?.channel.readyState === 'open') joined.channel.send(JSON.stringify({ want: is } satisfies ComputerSays))
  }
  const rest = () => {
    clearTimeout(resting)
    resting = setTimeout(() => {
      if (!looking) want(false)
    }, PHONE.staysOnMs)
  }

  /** Waits until it's so, or until it can't be any more. */
  const until = (isSo: () => boolean, cant: () => boolean, forMs: number) =>
    new Promise<void>((done, not) => {
      const look = () => {
        if (isSo()) end(done)
        else if (cant()) end(() => not(new Fault('phone-away')))
      }
      const late = setTimeout(() => end(() => not(new Fault('phone-away'))), forMs)
      const end = (then: () => void) => {
        clearTimeout(late)
        waiting.delete(look)
        then()
      }
      waiting.add(look)
      look()
    })

  async function see(): Promise<Camera> {
    looking++
    let isOpen = true
    const close = () => {
      if (!isOpen) return
      isOpen = false
      if (--looking === 0) rest()
    }
    try {
      await until(
        () => now.state === 'ready',
        () => over || isHere === false || now.state === 'elsewhere',
        PHONE.foundWithinMs,
      )
      want(true)
      await until(
        () => joined?.camera === 'on',
        () => over || !joined || joined.camera === 'away' || joined.camera === 'no',
        PHONE.picturesWithinMs,
      )
      const { track } = joined!
      await pictures(track)
      return {
        track,
        id: PHONE_CAMERA,
        name: now.name ?? '',
        close,
        gone(then) {
          const once = () => {
            losing.delete(once)
            then()
          }
          losing.add(once)
          return () => {
            losing.delete(once)
          }
        },
      }
    } catch (error) {
      close()
      throw error
    }
  }
  bringCamera(see)

  return {
    close() {
      over = true
      clearTimeout(again)
      clearTimeout(resting)
      bringCamera(undefined)
      drop()
      line.close()
      tellAll(waiting)
    },
  }
}

/** The browser calls it muted until the first piece of picture is here. */
const pictures = (track: MediaStreamTrack) =>
  new Promise<void>((done, not) => {
    if (!track.muted) return done()
    const late = setTimeout(() => not(new Fault('phone-away')), PHONE.picturesWithinMs)
    track.addEventListener(
      'unmute',
      () => {
        clearTimeout(late)
        done()
      },
      { once: true },
    )
  })
