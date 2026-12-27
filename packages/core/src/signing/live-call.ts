// One live call to Sign-Speak, straight from the camera. The web page and the Mac app share it.
import { SIGN_API } from '../constants/origins'
import { ADDRESS_WAIT_MS, DEADLINE_MS, PREROLL_FRAMES, DISCONNECTED_MS } from '../constants/signing'
import { type LivePass, SigningError } from './contract'
import { type LiveMessage, readLiveMessage } from './live-events'

const CALLS = `${SIGN_API}/v1/realtime/calls`
const CHANNEL = 'sign-speak-events'
// VP8's first picture came sooner in our tests. The rest are helpers that carry lost packets.
const CODECS = ['video/VP8', 'video/H264', 'video/rtx', 'video/red', 'video/ulpfec']

export type LiveStep = 'offer' | 'answer' | 'channel-open' | 'connected' | 'start-sent' | 'stop-sent'

export type LiveCallOptions = {
  pass: LivePass
  /** The camera, if it's already on. Otherwise add it later with `show`. */
  camera?: MediaStreamTrack
  avatar?: boolean
  relayOnly?: boolean
  onMessage: (message: LiveMessage) => void
  onStep?: (step: LiveStep) => void
  onAvatar?: (stream: MediaStream) => void
  /** The connection broke, or never came up. Not called after `hangUp`. */
  onLost: () => void
}

export type LiveCall = ReturnType<typeof prepareLiveCall>

/** Opens the line to Sign-Speak early, so the first real request doesn't pay for it. */
export const warmUp = () =>
  fetch(`${SIGN_API}/health`, { mode: 'no-cors', credentials: 'omit', cache: 'no-store' }).then(
    () => {},
    () => {},
  )

/** Gets a call ready without starting it. Do this before the person presses, then `connect`. */
export function prepareLiveCall(options: LiveCallOptions) {
  const { pass, onMessage, onStep, onAvatar, onLost } = options
  const authorization = `Bearer ${pass.secret}`
  const connection = new RTCPeerConnection({
    iceServers: pass.iceServers,
    iceTransportPolicy: options.relayOnly ? 'relay' : 'all',
    // One route for everything, so the addresses are looked up once.
    bundlePolicy: 'max-bundle',
  })
  const channel = connection.createDataChannel(CHANNEL)

  // Sign-Speak reads the first section as audio and the second as video, even with no microphone.
  const audio = connection.addTransceiver('audio', { direction: 'sendonly' })
  const video = connection.addTransceiver(options.camera ?? 'video', {
    direction: options.avatar ? 'sendrecv' : 'sendonly',
  })
  preferCodecs(video)

  let callUrl: URL | undefined
  let over = false
  let offered = false
  const found: (RTCIceCandidate | null)[] = []
  const addressesFound = Promise.withResolvers<void>()

  const sendFound = () => {
    if (!callUrl || found.length === 0) return
    void fetch(callUrl, {
      method: 'PATCH',
      headers: { authorization, 'content-type': 'application/trickle-ice-sdpfrag' },
      body: candidateLines(connection, found.splice(0)),
      signal: AbortSignal.timeout(DEADLINE_MS.answer),
    }).catch(() => {}) // A lost candidate only matters if none get through, and then `onLost` fires.
  }

  let silent: ReturnType<typeof setTimeout> | undefined
  const lost = () => {
    clearTimeout(silent)
    if (over) return
    void hangUp()
    onLost()
  }

  connection.addEventListener('icecandidate', ({ candidate }) => {
    if (!candidate) addressesFound.resolve()
    if (!offered) return // The offer will carry it.
    found.push(candidate)
    sendFound()
  })
  connection.addEventListener('connectionstatechange', () => {
    clearTimeout(silent)
    if (connection.connectionState === 'connected') onStep?.('connected')
    // It may come back by itself, but waiting for "failed" would take half a minute.
    if (connection.connectionState === 'disconnected') silent = setTimeout(lost, DISCONNECTED_MS)
    if (connection.connectionState === 'failed') lost()
  })
  connection.addEventListener('track', ({ track, streams }) => {
    if (track.kind === 'video') onAvatar?.(streams[0] ?? new MediaStream([track]))
  })
  channel.addEventListener('open', () => onStep?.('channel-open'))
  channel.addEventListener('close', lost)
  channel.addEventListener('message', ({ data }) => {
    const message = typeof data === 'string' ? readLiveMessage(data) : undefined
    if (message && !over) onMessage(message)
  })

  const send = (event: { type: string } & Record<string, unknown>) => {
    if (channel.readyState !== 'open') return false
    channel.send(JSON.stringify({ event_id: crypto.randomUUID(), ...event }))
    return true
  }

  const described = connection.setLocalDescription()
  described.catch(() => {}) // Fails if we hang up without ever calling. `connect` still hears of a real failure.
  const waitedLongEnough = pause(ADDRESS_WAIT_MS) // Counted from now, not from the press.

  /** Resolves once Sign-Speak has answered. "Ready" comes later, as a message. */
  const connect = async () => {
    await described
    await Promise.race([addressesFound.promise, waitedLongEnough])
    offered = true
    onStep?.('offer')
    const response = await fetch(CALLS, {
      method: 'POST',
      headers: { authorization, 'content-type': 'application/sdp' },
      body: connection.localDescription?.sdp,
      signal: AbortSignal.timeout(DEADLINE_MS.answer),
    }).catch((cause: unknown) => {
      throw new SigningError(isTimeout(cause) ? 'too-slow' : 'offline', { cause })
    })
    if (response.status !== 201) throw new SigningError(failureFor(response.status))
    const place = response.headers.get('location')
    if (place) callUrl = new URL(place, SIGN_API)
    const sdp = await response.text()
    if (over) {
      await endCall()
      return
    }
    onStep?.('answer')
    await connection.setRemoteDescription({ type: 'answer', sdp })
    sendFound()
  }

  const endCall = async () => {
    if (!callUrl) return
    // 401 and 404 both mean the call has already ended.
    await fetch(callUrl, {
      method: 'DELETE',
      headers: { authorization },
      keepalive: true,
      signal: AbortSignal.timeout(DEADLINE_MS.hangUp),
    }).catch(() => {}) // Closing the connection ends the call anyway.
  }

  async function hangUp() {
    if (over) return
    over = true
    // Both at once: if the page is closing, nothing after the first wait would run and the place would stay taken.
    await Promise.all([endCall(), ...[audio, video].map(({ sender }) => sender.replaceTrack(null).catch(() => {}))])
    connection.close()
  }

  return {
    connect,
    hangUp,
    stats: () => connection.getStats(),
    /** Turns the camera picture on, or off with `null`, without a new call. */
    show: async (camera: MediaStreamTrack | null) => {
      await video.sender.replaceTrack(camera)
      if (camera) await keepPictureWhole(video.sender)
    },
    /** What it listens to, or nothing. */
    hear: (sound: MediaStreamTrack | null) => audio.sender.replaceTrack(sound),
    /** Our own voice in the room must not come back as somebody else's words. */
    listen: (isOn: boolean) => send({ type: isOn ? 'asr.unmute' : 'asr.mute' }),
    /** Whether the avatar signs what is said. While she's off nothing is signed, and nothing is billed. */
    interpret: (isOn: boolean) => send({ type: isOn ? 'slg.enable' : 'slg.disable' }),
    start: (prerollFrames = PREROLL_FRAMES) => {
      if (send({ type: 'slr.start', preroll_frames: prerollFrames })) onStep?.('start-sent')
    },
    stop: () => {
      if (send({ type: 'slr.stop' })) onStep?.('stop-sent')
    },
    sign: (text: string) => send({ type: 'slg.render', text }),
    stopSigning: () => send({ type: 'slg.cancel' }),
  }
}

export const isReady = (message: LiveMessage) =>
  message.type === 'session.admitted' ||
  (message.type === 'session.created' && message.session.status === 'active')

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

const isTimeout = (error: unknown) => error instanceof DOMException && error.name === 'TimeoutError'

const failureFor = (status: number) => {
  if (status === 401 || status === 403) return 'not-allowed'
  if (status === 402) return 'no-credit'
  if (status === 429 || status === 503) return 'busy'
  return 'unknown'
}

function preferCodecs(video: RTCRtpTransceiver) {
  const known = RTCRtpReceiver.getCapabilities('video')?.codecs ?? []
  const wanted = known
    .filter(({ mimeType }) => CODECS.includes(mimeType))
    .toSorted((a, b) => CODECS.indexOf(a.mimeType) - CODECS.indexOf(b.mimeType))
  if (wanted.length > 0) video.setCodecPreferences(wanted)
}

// On a weak line, neither a smaller nor a jerkier picture reads well. The recording covers that turn.
async function keepPictureWhole(sender: RTCRtpSender) {
  if (sender.track) sender.track.contentHint = 'motion'
  const settings = { ...sender.getParameters(), degradationPreference: 'maintain-framerate-and-resolution' }
  // Only newer Chromium knows this value, and the type list doesn't have it yet.
  await sender.setParameters(settings as RTCRtpSendParameters).catch(() => {})
}

/** Addresses found after the offer went out, as an SDP fragment (RFC 8840). */
function candidateLines(connection: RTCPeerConnection, candidates: (RTCIceCandidate | null)[]) {
  const lines: string[] = []
  const real = candidates.filter((candidate): candidate is RTCIceCandidate => Boolean(candidate?.candidate))
  for (const [mid, group] of Map.groupBy(real, ({ sdpMid }) => sdpMid ?? '0')) {
    const section = connection.getTransceivers().find((transceiver) => transceiver.mid === mid)
    const kind = section?.receiver.track.kind ?? 'audio'
    lines.push(`m=${kind} 9 UDP/TLS/RTP/SAVPF 0`, `a=mid:${mid}`)
    lines.push(...group.map(({ candidate }) => `a=${candidate}`))
  }
  if (real.length < candidates.length) lines.push('a=end-of-candidates')
  return `${lines.join('\r\n')}\r\n`
}
