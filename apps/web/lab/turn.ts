// One measured turn, for the lab page and for the scripts that drive it.
import { CAMERA, DEADLINE_MS } from '@app/core/constants/signing'
import { FIRST, getLivePass, readRecording } from '@app/core/signing/api'
import { type LivePass, SigningError, type Words } from '@app/core/signing/contract'
import { type LiveCall, isReady, prepareLiveCall, warmUp } from '@app/core/signing/live-call'
import type { LiveMessage } from '@app/core/signing/live-events'
import { cleanCopy, startRecording } from '@app/core/signing/recording'

export type Source = { camera: MediaStreamTrack; begin: () => Promise<void>; ended: Promise<void>; close: () => void }

export type TurnOptions = {
  /** Picture there when the call opens, as the docs do it. Otherwise it joins a call that opened empty. */
  cameraFirst?: boolean
  relayOnly?: boolean
  /** Everything that can happen before the press does. */
  ahead?: boolean
  pass?: LivePass
  /** Calls the whole turn off, at any point. */
  signal?: AbortSignal
  onStopped?: () => void
  /** Signs made before this are never read. */
  onSignNow?: () => void
  onDraft?: (text: string) => void
}

export type TurnResult = {
  live: Words | null
  failure?: string
  drafts: { at: number; text: string }[]
  marks: Record<string, number>
  creditSeconds: number
  sent: { width?: number; height?: number; fps?: number; frames?: number; codec?: string; path?: string; lost?: number; roundTripMs?: number }
  recording?: Blob
}

export const within = <T>(work: Promise<T>, ms: number) =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new SigningError('too-slow')), ms)
    }),
  ])

export const CANCELLED = 'cancelled'

/** Stops waiting for `work` once the person calls it off. */
export function orCancelled<T>(work: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return work
  return new Promise((resolve, reject) => {
    const cancel = () => reject(new Error(CANCELLED))
    if (signal.aborted) cancel()
    signal.addEventListener('abort', cancel, { once: true })
    work.then(resolve, reject)
  })
}

/** Plays a clip onto a canvas at camera speed, standing still before and after like a person would. */
export async function clipSource(url: string, stopped?: Promise<void>): Promise<Source> {
  const player = document.createElement('video')
  player.muted = true
  player.playsInline = true
  player.src = url
  await new Promise((resolve, reject) => {
    player.addEventListener('loadeddata', resolve, { once: true })
    player.addEventListener('error', () => reject(new Error(`can't play ${url}`)), { once: true })
  })
  const canvas = document.createElement('canvas')
  canvas.width = CAMERA.width
  canvas.height = CAMERA.height
  const context = canvas.getContext('2d')
  let frame = 0
  const draw = () => {
    context?.drawImage(player, 0, 0, canvas.width, canvas.height)
    frame = requestAnimationFrame(draw)
  }
  draw()
  const [camera] = canvas.captureStream(CAMERA.frameRate).getVideoTracks()
  if (!camera) throw new Error('no picture from the clip')
  return {
    camera,
    begin: () => player.play(),
    ended: new Promise((resolve) => {
      player.addEventListener('ended', () => resolve(), { once: true })
      void stopped?.then(resolve)
    }),
    close: () => {
      cancelAnimationFrame(frame)
      camera.stop()
    },
  }
}

export async function cameraSource(untilStopped: Promise<void>): Promise<Source> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: CAMERA })
  const [camera] = stream.getVideoTracks()
  if (!camera) throw new Error('no camera')
  return { camera, begin: async () => {}, ended: untilStopped, close: () => camera.stop() }
}

export async function liveTurn(source: Source, options: TurnOptions = {}): Promise<TurnResult> {
  let pressed = performance.now()
  const marks: Record<string, number> = {}
  const mark = (name: string) => {
    marks[name] ??= Math.round(performance.now() - pressed)
  }
  const drafts: TurnResult['drafts'] = []
  let live: Words | null = null
  let failure: string | undefined
  let creditSeconds = 0
  const ready = Promise.withResolvers<void>()
  const done = Promise.withResolvers<Words>()
  const heard = Promise.withResolvers<void>()
  const started = Promise.withResolvers<void>()
  for (const { promise } of [ready, done, heard, started]) promise.catch(() => {})

  const failAll = (why: string) => {
    const error = new Error(why)
    ready.reject(error)
    done.reject(error)
    heard.reject(error)
    started.reject(error)
  }
  const onMessage = (message: LiveMessage) => {
    heard.resolve()
    mark(message.type)
    if (isReady(message)) ready.resolve()
    if (message.type === 'slr.started') started.resolve()
    if (message.type === 'session.waiting') marks.queue = message.queue_position ?? -1
    if (message.type === 'slr.transcript.delta') {
      drafts.push({ at: Math.round(performance.now() - pressed), text: message.text })
      options.onDraft?.(message.text)
    }
    if (message.type === 'slr.transcript.done') done.resolve(message)
    if (message.type === 'usage.update') creditSeconds += message.usage.input_seconds
    if (message.type === 'error') {
      failure = message.error.code
      if (message.fatal) failAll(message.error.code)
    }
  }
  const begin = async () => prepareLiveCall({
    pass: options.pass ?? (await getLivePass({ avatar: false })),
    camera: options.cameraFirst ? source.camera : undefined,
    relayOnly: options.relayOnly,
    onMessage,
    onStep: mark,
    onLost: () => failAll('lost'),
  })
  let call: LiveCall | undefined
  if (options.ahead) {
    ;[call] = await Promise.all([begin(), warmUp()])
    await new Promise((resolve) => {
      setTimeout(resolve, 2_500)
    })
    pressed = performance.now()
  }
  const recorder = startRecording(source.camera)
  call ??= await begin()
  const { signal } = options
  mark('prepared')
  let sent: TurnResult['sent'] = {}
  try {
    await orCancelled(call.connect(), signal)
    await call.show(source.camera)
    await orCancelled(within(heard.promise, 20_000), signal)
    await orCancelled(within(ready.promise, 20_000), signal)
    mark('ready')
    await framesFlowing(call)
    mark('frames')
    call.start()
    // Signs made before this are never read.
    await orCancelled(within(started.promise, 10_000), signal)
    await source.begin()
    mark('signing')
    options.onSignNow?.()
    await orCancelled(Promise.race([source.ended, done.promise]), signal)
    mark('hands-down')
    sent = await whatWasSent(call)
    call.stop()
    options.onStopped?.()
    live = await orCancelled(within(done.promise, DEADLINE_MS.finalWords * 4), signal)
    mark('final')
    // The bill arrives just after the words.
    await new Promise((resolve) => {
      setTimeout(resolve, 700)
    })
  } catch (error) {
    failure ??= error instanceof Error ? error.message : 'unknown'
  } finally {
    await call.hangUp()
  }
  const recording = await recorder.stop()
  return { live: live && { text: live.text, confidence: live.confidence, segments: live.segments }, failure, drafts, marks, creditSeconds, sent, recording }
}

type Sent = RTCOutboundRtpStreamStats & { framesPerSecond?: number; frameWidth?: number; frameHeight?: number }

async function outbound(call: LiveCall) {
  const stats = [...(await call.stats()).values()]
  return { stats, video: stats.find((item): item is Sent => item.type === 'outbound-rtp' && item.kind === 'video') }
}

export async function framesFlowing(call: LiveCall) {
  for (let tries = 0; tries < 100; tries++) {
    if (((await outbound(call)).video?.framesEncoded ?? 0) > 5) return
    await new Promise((resolve) => {
      setTimeout(resolve, 30)
    })
  }
}

async function whatWasSent(call: LiveCall): Promise<TurnResult['sent']> {
  const { stats, video } = await outbound(call)
  const pair = stats.find((item) => item.type === 'candidate-pair' && item.nominated && item.state === 'succeeded')
  const local = stats.find((item) => item.id === pair?.localCandidateId)
  const heardBack = stats.find((item) => item.type === 'remote-inbound-rtp' && item.kind === 'video')
  return {
    lost: heardBack?.packetsLost,
    roundTripMs: pair && Math.round(pair.currentRoundTripTime * 1000),
    width: video?.frameWidth,
    height: video?.frameHeight,
    fps: video?.framesPerSecond,
    frames: video?.framesEncoded,
    codec: stats.find((item) => item.id === video?.codecId)?.mimeType,
    path: local && `${local.candidateType}/${local.protocol}${local.relayProtocol ? `/${local.relayProtocol}` : ''}`,
  }
}

export async function recordedTurn(clip: Blob, { hint, clean = false, signal }: { hint?: string; clean?: boolean; signal?: AbortSignal } = {}) {
  const started = performance.now()
  const file = clean ? await cleanCopy(clip) : clip
  const cleanedMs = Math.round(performance.now() - started)
  const read = await readRecording({ id: crypto.randomUUID(), clip: file, ...FIRST, hint, signal })
  return { words: read, ms: Math.round(performance.now() - started), cleanedMs, bytes: file.size, type: file.type }
}
