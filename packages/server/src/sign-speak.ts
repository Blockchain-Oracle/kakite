// Every call our server makes to Sign-Speak. What was signed, a hint or a secret is never written down anywhere.
import { Fault, type FaultCode } from '@kakite/core/faults'
import { LinePass } from '@kakite/core/signing/contract'
import { FILM_SLACK_S, PASS_LASTS_S, PICTURE } from '@kakite/core/signing/numbers'
import type { Voice } from '@kakite/core/ways'
import { z } from 'zod'
import { env } from './env.ts'

const ADDRESS = 'https://api.sign-speak.com/v1'
const ANSWERS_WITHIN_MS = 20_000, FILM_SENT_WITHIN_MS = 50_000
const CHECKED_WITHIN_MS = 25_000, LOOK_AGAIN_MS = 400
/** Its voices, by our names for them. They speak English only: every other language was refused, 29 December 2026. */
const VOICES: Record<Voice, string> = { woman: 'default-female', man: 'default-male' }

/** The quick one reads live, and films too. The careful one reads again, so that "both say so" means something. */
const QUICK = 'iris.5.glance', DRAFT = 'iris.5.glimpse', CAREFUL = 'iris.5.gaze'

const CODES: Record<string, FaultCode> = { insufficient_credits: 'hours-used', account_suspended: 'hours-used', quota_exceeded: 'hours-used', too_many_waiting: 'places-taken', unsupported_media: 'film-unreadable' }
const UNREADABLE = [400, 413, 422]

type Call = Omit<RequestInit, 'signal'> & { within?: number }
/** What it said, for whoever runs Kakite: a number and its own word for it, never more. */
const said = (code: string, cause?: unknown) => Object.assign(new Error('Sign-Speak said no', { cause }), { code })

async function call(path: string, { within = ANSWERS_WITHIN_MS, ...init }: Call = {}) {
  const answer = await fetch(`${ADDRESS}${path}`, { ...init, headers: { authorization: `Bearer ${env.signSpeak}`, ...init.headers }, signal: AbortSignal.timeout(within) }).catch((cause: unknown) => {
    throw new Fault('sign-speak-down', said(cause instanceof Error ? cause.name : 'no answer', cause))
  })
  if (answer.ok) return answer
  const code = Problem.safeParse(await answer.json().catch(() => undefined)).data?.error.code ?? 'none'
  throw new Fault(CODES[code] ?? (UNREADABLE.includes(answer.status) ? 'film-unreadable' : 'sign-speak-down'), said(`${answer.status} ${code}`))
}

/** It answered, and wouldn't. So nothing was used. When nobody answered, nobody knows. */
export const saidNo = (error: unknown) => error instanceof Fault && /^\d/.test(String((error.cause as { code?: unknown } | undefined)?.code))

async function ask<T extends z.ZodType>(shape: T, path: string, init?: Call): Promise<z.infer<T>> {
  const found = shape.safeParse(await (await call(path, init)).json().catch(() => undefined))
  if (!found.success) throw new Fault('sign-speak-down', said('unexpected answer'))
  return found.data
}
const json = (body: object): Call => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

const Problem = z.object({ error: z.object({ code: z.string() }) })
const Secret = z.object({ client_secret: z.object({ value: z.string() }), ice_servers: LinePass.shape.iceServers })
const File = z.object({ id: z.string(), status: z.enum(['processing', 'ready', 'rejected']), duration_sec: z.number().nullish() })
const Job = z.object({ id: z.string(), status: z.enum(['queued', 'in_progress', 'completed', 'failed', 'canceled']), text: z.string().nullish(), usage: z.object({ input_seconds: z.number() }).nullish() })
const Hours = z.object({ quota: z.object({ input_seconds: z.object({ limit_seconds: z.number().nullable(), used_seconds: z.number() }) }) })

/** Opens one call, straight from the device to Sign-Speak. */
export async function newSecret() {
  const { client_secret, ice_servers } = await ask(Secret, '/realtime/client_secrets', json({
    expires_after_seconds: PASS_LASTS_S,
    session: { modalities: ['slr'], slr: { model: QUICK, fps: PICTURE.fps, interim: { model: DRAFT, rate_hz: 1 } } },
  }))
  return { secret: client_secret.value, iceServers: ice_servers }
}

/** Frees its place at once. If it's already over, that's fine too. */
export const hangUp = (id: string) => call(`/realtime/calls/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() => {}, () => {})

const pause = (ms: number) => new Promise((resolve) => { setTimeout(resolve, ms) })

/** Hands a film over, and waits until Sign-Speak has looked at it. It measures the length itself, so nobody can say a long film is a short one. */
export async function giveFilm(film: Blob, type: string, seconds: number, named: (id: string) => Promise<unknown>) {
  const form = new FormData()
  // Sign-Speak wants the purpose first.
  form.append('purpose', 'input')
  form.append('file', film, type === 'video/webm' ? 'film.webm' : 'film.mp4')
  let file = await ask(File, '/files', { method: 'POST', body: form, within: FILM_SENT_WITHIN_MS })
  await named(file.id)
  for (const until = Date.now() + CHECKED_WITHIN_MS; file.status === 'processing' && Date.now() < until;) {
    await pause(LOOK_AGAIN_MS)
    file = await ask(File, `/files/${encodeURIComponent(file.id)}`)
  }
  if (file.status === 'processing') throw new Fault('sign-speak-down', said('still checking the film'))
  if (file.status === 'rejected') throw new Fault('film-unreadable', said('film rejected'))
  if ((file.duration_sec ?? 0) > seconds + FILM_SLACK_S) throw new Fault('not-understood')
  return file.id
}

export const deleteFilm = (id: string) => call(`/files/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() => true, () => false)

/** The same `key` is the same reading, however often it's asked for. */
export const readFilm = async ({ key, file, careful, hint }: { key: string; file: string; careful: boolean; hint?: string | undefined }) => {
  const asked = json({ model: careful ? CAREFUL : QUICK, input: { file_id: file }, ...(hint && { hint }) })
  return (await ask(Job, '/sign/translations', { ...asked, headers: { ...asked.headers, 'idempotency-key': key } })).id
}

export async function howIsReading(id: string) {
  const { status, text, usage } = await ask(Job, `/sign/translations/${encodeURIComponent(id)}`)
  if (status === 'completed') return { now: 'read' as const, words: text?.trim() ?? '', seconds: usage?.input_seconds }
  return { now: status === 'failed' || status === 'canceled' ? ('unreadable' as const) : ('reading' as const) }
}

/** What Sign-Speak itself says is left, for everything we have. */
export async function secondsLeft() {
  const { quota: { input_seconds: { limit_seconds: limit, used_seconds: used } } } = await ask(Hours, `/usage?start_time=${Math.floor(Date.now() / 1_000) - 3_600}`)
  return limit === null ? undefined : Math.max(0, limit - used)
}

/** Says this aloud, as an MP3. */
export const speak = async (words: string, voice: Voice, within: number) => (await call('/audio/speech', { ...json({ input: words, voice: VOICES[voice], language: 'en' }), within })).arrayBuffer()
