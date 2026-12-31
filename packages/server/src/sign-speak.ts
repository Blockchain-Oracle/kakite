// Every call our server makes to Sign-Speak. What was signed, a hint or a secret is never written down anywhere.
import { Fault, type FaultCode } from '@kakite/core/faults'
import { LinePass, Phrases, type SoundType } from '@kakite/core/signing/contract'
import { FILM_SLACK_S, PASS_LASTS_S, PICTURE } from '@kakite/core/signing/numbers'
import type { Signer, Voice } from '@kakite/core/ways'
import { z } from 'zod'
import { env } from './env.ts'

const ADDRESS = 'https://api.sign-speak.com/v1'
const ANSWERS_WITHIN_MS = 20_000,
  FILM_SENT_WITHIN_MS = 50_000
const CHECKED_WITHIN_MS = 25_000,
  LOOK_AGAIN_MS = 400
/** Its voices, by our names for them. They speak English only: every other language was refused, 29 December 2026. */
const VOICES: Record<Voice, string> = { woman: 'default-female', man: 'default-male' }

/** Its three signers that can be cut out, by our names for them. */
const SIGNERS: Record<Signer, string> = { one: 'v2-subject-1', two: 'v2-subject-2', three: 'v2-subject-3' }
/** Live it signs 29 pictures a second at the most. Without the last one it leaves out what it thinks nobody needs. */
const SIGNS_LIVE = { background: 'transparent', fps: 29, discourse_management: false } as const
const SIGNS_FILMS = 'slg.3.md'

/** The quick one reads live, and films too. The careful one reads again, so that "both say so" means something. */
const QUICK = 'iris.5.glance',
  DRAFT = 'iris.5.glimpse',
  CAREFUL = 'iris.5.gaze'
/** It writes down what's said aloud, English only. It takes from the same hours as reading signs, second for second: tried on 30 December 2026. */
const HEARS = 'asr.1'

const CODES: Record<string, FaultCode> = {
  insufficient_credits: 'hours-used',
  account_suspended: 'hours-used',
  quota_exceeded: 'hours-used',
  too_many_waiting: 'places-taken',
  unsupported_media: 'film-unreadable',
}
const UNREADABLE = [400, 413, 422]

type Call = Omit<RequestInit, 'signal'> & { within?: number }
/** What it said, for whoever runs Kakite: a number and its own word for it, never more. */
const said = (code: string, cause?: unknown) => Object.assign(new Error('Sign-Speak said no', { cause }), { code })

async function call(path: string, { within = ANSWERS_WITHIN_MS, ...init }: Call = {}) {
  const answer = await fetch(`${ADDRESS}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${env.signSpeak}`, ...init.headers },
    signal: AbortSignal.timeout(within),
  }).catch((cause: unknown) => {
    throw new Fault('sign-speak-down', said(cause instanceof Error ? cause.name : 'no answer', cause))
  })
  if (answer.ok) return answer
  const code = Problem.safeParse(await answer.json().catch(() => undefined)).data?.error.code ?? 'none'
  throw new Fault(
    CODES[code] ?? (UNREADABLE.includes(answer.status) ? 'film-unreadable' : 'sign-speak-down'),
    said(`${answer.status} ${code}`),
  )
}

const codeOf = (error: unknown) =>
  error instanceof Fault ? String((error.cause as { code?: unknown } | undefined)?.code) : ''
/** It answered, and wouldn't. So nothing was used. When nobody answered, nobody knows. */
export const saidNo = (error: unknown) => /^\d/.test(codeOf(error))
/** It looked at what was asked, and said no to it. When it was broken itself, it may have begun all the same. */
export const neverBegan = (error: unknown) => codeOf(error).startsWith('4')

async function ask<T extends z.ZodType>(shape: T, path: string, init?: Call): Promise<z.infer<T>> {
  const found = shape.safeParse(await (await call(path, init)).json().catch(() => undefined))
  if (!found.success) throw new Fault('sign-speak-down', said('unexpected answer'))
  return found.data
}
const json = (body: object): Call => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

const Problem = z.object({ error: z.object({ code: z.string() }) })
const Secret = z.object({ client_secret: z.object({ value: z.string() }), ice_servers: LinePass.shape.iceServers })
const File = z.object({
  id: z.string(),
  status: z.enum(['processing', 'ready', 'rejected']),
  duration_sec: z.number().nullish(),
})
const Job = z.object({
  id: z.string(),
  status: z.enum(['queued', 'in_progress', 'completed', 'failed', 'canceled']),
  text: z.string().nullish(),
  segments: Phrases.optional().catch(undefined),
  usage: z.object({ input_seconds: z.number() }).nullish(),
})
const Signed = z.object({
  id: z.string(),
  status: Job.shape.status,
  output: z.object({ file_id: z.string(), url: z.url() }).nullish(),
  usage: Job.shape.usage,
})
const Hours = z.object({
  quota: z.object({ input_seconds: z.object({ limit_seconds: z.number().nullable(), used_seconds: z.number() }) }),
})

/** Opens one call, straight from the device to Sign-Speak. It reads, and it signs back. */
export async function newSecret(signer: Signer) {
  const { client_secret, ice_servers } = await ask(
    Secret,
    '/realtime/client_secrets',
    json({
      expires_after_seconds: PASS_LASTS_S,
      session: {
        modalities: ['slr', 'slg'],
        slr: { model: QUICK, fps: PICTURE.fps, interim: { model: DRAFT, rate_hz: 1 } },
        slg: { avatar: SIGNERS[signer], ...SIGNS_LIVE },
      },
    }),
  )
  return { secret: client_secret.value, iceServers: ice_servers }
}

/** Frees its place at once. If it's already over, that's fine too. */
export const hangUp = (id: string) =>
  call(`/realtime/calls/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(
    () => {},
    () => {},
  )

const pause = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

const NAMES: Record<SoundType, string> = {
  'audio/ogg': 'voice.ogg',
  'audio/mpeg': 'voice.mp3',
  'audio/mp4': 'voice.m4a',
  'audio/wav': 'voice.wav',
}
const nameOf = (type: string) => NAMES[type as SoundType] ?? (type === 'video/webm' ? 'film.webm' : 'film.mp4')

/** Hands a film or a sound over, and waits until Sign-Speak has looked at it. It measures the length itself, so nobody can say a long film is a short one. */
export async function giveFilm(film: Blob, type: string, seconds: number, named: (id: string) => Promise<unknown>) {
  const form = new FormData()
  // Sign-Speak wants the purpose first.
  form.append('purpose', 'input')
  form.append('file', film, nameOf(type))
  const file = await ask(File, '/files', { method: 'POST', body: form, within: FILM_SENT_WITHIN_MS })
  await named(file.id)
  return lookedAt(file, seconds)
}
export const askAboutFilm = (id: string) => ask(File, `/files/${encodeURIComponent(id)}`)
/** Until it's ready to be used. */
export async function lookedAt(its: z.infer<typeof File>, seconds: number) {
  let file = its
  for (const until = Date.now() + CHECKED_WITHIN_MS; file.status === 'processing' && Date.now() < until;) {
    await pause(LOOK_AGAIN_MS)
    file = await askAboutFilm(file.id)
  }
  if (file.status === 'processing') throw new Fault('sign-speak-down', said('still checking the film'))
  if (file.status === 'rejected') throw new Fault('film-unreadable', said('film rejected'))
  if ((file.duration_sec ?? 0) > seconds + FILM_SLACK_S) throw new Fault('not-understood')
  return file.id
}

export const deleteFilm = (id: string) =>
  call(`/files/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(
    () => true,
    (error: unknown) => codeOf(error).startsWith('404'),
  )

/** Asks for a job, and gives back where to look how far it is. The same `key` is the same job, however often it's asked for. */
const begins = async (path: string, key: string, body: object) => {
  const asked = json(body)
  return `${path}/${encodeURIComponent((await ask(Job, path, { ...asked, headers: { ...asked.headers, 'idempotency-key': key } })).id)}`
}
type Asked = { key: string; file: string; hint?: string | undefined }
export const readFilm = ({ key, file, careful, hint }: Asked & { careful: boolean }) =>
  begins('/sign/translations', key, {
    model: careful ? CAREFUL : QUICK,
    input: { file_id: file },
    ...(hint && { hint }),
  })
/** What's said in it. */
export const hearSound = ({ key, file, hint }: Asked) =>
  begins('/audio/transcriptions', key, {
    model: HEARS,
    input: { file_id: file },
    language: 'en',
    ...(hint && { hint }),
  })

/** `seconds`: what it really used. */
export const howIs = async (where: string) => {
  const { status, text, usage, segments } = await ask(Job, where),
    seconds = usage?.input_seconds ?? 0
  if (status === 'completed')
    return { now: 'read' as const, words: text?.trim() ?? '', seconds, ...(segments?.length && { segments }) }
  return { now: status === 'failed' || status === 'canceled' ? ('unreadable' as const) : ('reading' as const), seconds }
}
/** Nobody wants it any more. What it did until now stays used. */
export const endJob = (where: string) =>
  call(`${where}/cancel`, { method: 'POST' }).then(
    () => {},
    () => {},
  )

/** Signs this on a film, cut out. What comes back is its own big kind of film, 20 MB for 3 seconds. There it's deleted at once. */
export async function signFilm(words: string, signer: Signer, within: number) {
  const until = Date.now() + within,
    asked = json({ model: SIGNS_FILMS, input: { text: words }, avatar: SIGNERS[signer], background: 'transparent' })
  let job = await ask(Signed, '/sign/generations', {
    ...asked,
    headers: { ...asked.headers, 'idempotency-key': crypto.randomUUID() },
  })
  // Asked for by now. When only looking how far it is goes wrong, that isn't a no.
  const look = (path: string) =>
    ask(Signed, path).catch((cause: unknown) => {
      throw new Fault('sign-speak-down', said('lost sight of it', cause))
    })
  while (job.status === 'queued' || job.status === 'in_progress') {
    if (Date.now() > until) {
      void call(`/sign/generations/${encodeURIComponent(job.id)}/cancel`, { method: 'POST' }).catch(() => {})
      throw new Fault('sign-speak-down', said('still signing'))
    }
    await pause(LOOK_AGAIN_MS)
    job = await look(`/sign/generations/${encodeURIComponent(job.id)}`)
  }
  if (job.status !== 'completed' || !job.output) throw new Fault('sign-speak-down', said(`film ${job.status}`))
  try {
    const film = await fetch(job.output.url, { signal: AbortSignal.timeout(FILM_SENT_WITHIN_MS) }).catch(
      (cause: unknown) => {
        throw new Fault('sign-speak-down', said('no film', cause))
      },
    )
    if (!film.ok) throw new Fault('sign-speak-down', said(`film ${film.status}`))
    return { film: Buffer.from(await film.arrayBuffer()), seconds: job.usage?.input_seconds ?? 0 }
  } finally {
    void deleteFilm(job.output.file_id)
  }
}

/** What Sign-Speak itself says is left, for everything we have. */
export async function secondsLeft() {
  const {
    quota: {
      input_seconds: { limit_seconds: limit, used_seconds: used },
    },
  } = await ask(Hours, `/usage?start_time=${Math.floor(Date.now() / 1_000) - 3_600}`)
  return limit === null ? undefined : Math.max(0, limit - used)
}

/** Says this aloud, as an MP3. */
export const speak = async (words: string, voice: Voice, within: number) =>
  (
    await call('/audio/speech', { ...json({ input: words, voice: VOICES[voice], language: 'en' }), within })
  ).arrayBuffer()
