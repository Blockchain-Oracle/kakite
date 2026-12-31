// One live call to Sign-Speak, straight from this device.
import { z } from 'zod'
import { Fault } from '../faults.ts'
import type { LinePass } from './contract.ts'
import { ADDRESS_WAIT_MS, DISCONNECTED_MS, HANG_UP_MS, LINE_ANSWERS_MS } from './numbers.ts'

const ADDRESS = 'https://api.sign-speak.com',
  CALLS = `${ADDRESS}/v1/realtime/calls`
const CHANNEL = 'sign-speak-events'
/** VP8's first picture came soonest when we measured. The rest carry lost pieces again. */
const CODECS = ['video/VP8', 'video/H264', 'video/rtx', 'video/red', 'video/ulpfec']

const Session = z.object({ status: z.string() })
/** What it says that we use. First guesses at words aren't here: they were wrong every time, so nobody ever sees one. */
const Said = z.discriminatedUnion('type', [
  z.object({ type: z.literal('session.created'), session: Session }),
  z.object({ type: z.literal('session.admitted'), session: Session }),
  z.object({ type: z.literal('session.waiting') }),
  z.object({ type: z.literal('slr.started') }),
  z.object({ type: z.literal('slr.transcript.done'), text: z.string() }),
  /** It signs this now. `client_event_id` is our own name for what we asked, and one long text can start more than once. */
  z.object({
    type: z.literal('slg.render.started'),
    client_event_id: z.string().nullish(),
    item_id: z.string(),
    text: z.string().nullish(),
  }),
  z.object({ type: z.literal('slg.render.done'), item_id: z.string(), status: z.string() }),
  z.object({ type: z.literal('usage.update'), usage: z.object({ input_seconds: z.number() }) }),
  z.object({ type: z.literal('error'), error: z.object({ code: z.string() }), fatal: z.boolean() }),
])
export type Said = z.infer<typeof Said>

function read(raw: unknown): Said | undefined {
  try {
    return Said.safeParse(JSON.parse(String(raw))).data
  } catch {
    return undefined
  }
}
const pause = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

type Options = {
  pass: Pick<LinePass, 'secret' | 'iceServers'>
  said: (said: Said) => void
  /** The picture of the signer, colour above and cut-out below. It's there from the start, also while nobody's signing. */ signer: (
    picture: MediaStreamTrack,
  ) => void
  /** It broke, or never came up. Not after `hangUp`. */ lost: () => void
}
export type Call = ReturnType<typeof openCall>

export function openCall({ pass, said, signer, lost }: Options) {
  const authorization = `Bearer ${pass.secret}`
  const line = new RTCPeerConnection({
    iceServers: pass.iceServers.map(({ urls, username, credential }) => ({
      urls,
      ...(username && { username }),
      ...(credential && { credential }),
    })),
    bundlePolicy: 'max-bundle',
  })
  const channel = line.createDataChannel(CHANNEL)
  // It reads the first part as sound and the second as the picture, even when there's no sound.
  line.addTransceiver('audio', { direction: 'sendonly' })
  const video = line.addTransceiver('video', { direction: 'sendrecv' })
  preferCodecs(video)

  let place: URL | undefined,
    over = false,
    offered = false,
    silent: ReturnType<typeof setTimeout> | undefined
  const found: (RTCIceCandidate | null)[] = [],
    allFound = Promise.withResolvers<void>()

  const tellFound = () => {
    if (!place || !found.length) return
    void fetch(place, {
      method: 'PATCH',
      headers: { authorization, 'content-type': 'application/trickle-ice-sdpfrag' },
      body: addressLines(line, found.splice(0)),
      signal: AbortSignal.timeout(LINE_ANSWERS_MS),
    }).catch(() => {}) // It only matters if none get through, and then `lost` is called.
  }
  const gone = () => {
    clearTimeout(silent)
    if (over) return
    void hangUp()
    lost()
  }

  line.addEventListener('icecandidate', ({ candidate }) => {
    if (!candidate) allFound.resolve()
    if (offered) {
      found.push(candidate)
      tellFound()
    }
  })
  line.addEventListener('track', ({ track }) => {
    if (track.kind === 'video') signer(track)
  })
  line.addEventListener('connectionstatechange', () => {
    clearTimeout(silent)
    // It may come back by itself. Waiting until it's called "failed" would take half a minute.
    if (line.connectionState === 'disconnected') silent = setTimeout(gone, DISCONNECTED_MS)
    if (line.connectionState === 'failed') gone()
  })
  channel.addEventListener('close', gone)
  channel.addEventListener('message', ({ data }) => {
    const one = read(data)
    if (one && !over) said(one)
  })

  const send = (event: object) => {
    if (channel.readyState === 'open') channel.send(JSON.stringify({ event_id: crypto.randomUUID(), ...event }))
  }
  const described = line.setLocalDescription(),
    waited = pause(ADDRESS_WAIT_MS)
  described.catch(() => {})

  /** Says Sign-Speak's own name for the call. That it's ready comes later, as something it says. */
  async function connect() {
    await described
    await Promise.race([allFound.promise, waited])
    offered = true
    const answer = await fetch(CALLS, {
      method: 'POST',
      headers: { authorization, 'content-type': 'application/sdp' },
      body: line.localDescription?.sdp ?? '',
      signal: AbortSignal.timeout(LINE_ANSWERS_MS),
    }).catch((cause: unknown) => {
      throw new Fault(navigator.onLine ? 'sign-speak-down' : 'no-internet', cause)
    })
    if (answer.status !== 201)
      throw new Fault(answer.status === 429 || answer.status === 503 ? 'places-taken' : 'sign-speak-down')
    const at = answer.headers.get('location')
    if (at) place = new URL(at, ADDRESS)
    const sdp = await answer.text()
    if (over) {
      await end()
      return undefined
    }
    await line.setRemoteDescription({ type: 'answer', sdp })
    tellFound()
    return place?.pathname.split('/').at(-1)
  }
  const end = async () => {
    if (place)
      await fetch(place, {
        method: 'DELETE',
        headers: { authorization },
        keepalive: true,
        signal: AbortSignal.timeout(HANG_UP_MS),
      }).catch(() => {})
  }

  async function hangUp() {
    if (over) return
    over = true
    // Both at once: when the page is closing, nothing after a first wait would run.
    await Promise.all([end(), video.sender.replaceTrack(null).catch(() => {})])
    line.close()
  }

  return {
    connect,
    hangUp,
    stats: () => line.getStats(),
    /** Nothing at all, when nobody is to be seen. */
    async show(picture: MediaStreamTrack | null) {
      if (picture) picture.contentHint = 'motion'
      await video.sender.replaceTrack(picture)
      if (!picture) return
      // On weak internet neither a smaller nor a jumpier picture can be read. Only newer Chrome knows this one.
      await video.sender
        .setParameters({
          ...video.sender.getParameters(),
          degradationPreference: 'maintain-framerate-and-resolution' as RTCDegradationPreference,
        })
        .catch(() => {})
    },
    start: (picturesBefore: number) => send({ type: 'slr.start', preroll_frames: picturesBefore }),
    stop: () => send({ type: 'slr.stop' }),
    /** The signer's picture only comes while somebody looks at it. */
    showSigner: (isOn: boolean) => send({ type: isOn ? 'slg.enable' : 'slg.disable' }),
    /** Signs this after whatever it's signing now. It comes back under `name`. */
    sign: (name: string, words: string) => send({ event_id: name, type: 'slg.render', text: words }),
    /** What's begun is paid for, and the rest never starts. */
    hush: () => send({ type: 'slg.cancel' }),
  }
}

function preferCodecs(video: RTCRtpTransceiver) {
  const wanted = (RTCRtpReceiver.getCapabilities('video')?.codecs ?? [])
    .filter(({ mimeType }) => CODECS.includes(mimeType))
    .toSorted((a, b) => CODECS.indexOf(a.mimeType) - CODECS.indexOf(b.mimeType))
  if (wanted.length) video.setCodecPreferences(wanted)
}

/** Addresses found after the offer went out, written the way RFC 8840 wants them. */
function addressLines(line: RTCPeerConnection, found: (RTCIceCandidate | null)[]) {
  const real = found.filter((one): one is RTCIceCandidate => Boolean(one?.candidate)),
    lines: string[] = []
  for (const [mid, group] of Map.groupBy(real, ({ sdpMid }) => sdpMid ?? '0')) {
    const kind = line.getTransceivers().find((one) => one.mid === mid)?.receiver.track.kind ?? 'audio'
    lines.push(`m=${kind} 9 UDP/TLS/RTP/SAVPF 0`, `a=mid:${mid}`, ...group.map(({ candidate }) => `a=${candidate}`))
  }
  if (real.length < found.length) lines.push('a=end-of-candidates')
  return `${lines.join('\r\n')}\r\n`
}
