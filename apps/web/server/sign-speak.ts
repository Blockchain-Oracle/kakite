// Every call our server makes to Sign-Speak. Never logs what was signed, the hint, or a pass.
import 'server-only'
import * as z from 'zod'
import { SIGN_API } from '@app/core/constants/origins'
import {
  DRAFTS_PER_SECOND,
  DRAFT_MODEL,
  CHECK_MODEL,
  FINAL_MODEL,
  HEARING_MODEL,
  PASS_LIFETIME_S,
  READING_FPS,
} from '@app/core/constants/signing'
import type { Voice } from '@app/core/constants/calls'
import { AVATAR_MODEL, READER_AVATAR, READER_COLOUR } from '@app/core/constants/reading'
import { type Failure, type LivePass, type Reader, SigningError, livePass, words } from '@app/core/signing/contract'
import { signSpeakKey } from './env'
import type { Pool } from './ledger'
import { noted } from './running'

const TIMEOUT_MS = 20_000
const UPLOAD_TIMEOUT_MS = 50_000

const problem = z.object({ error: z.object({ code: z.string() }) })

const FAILURE_BY_CODE: Record<string, Failure> = {
  insufficient_credits: 'no-credit',
  account_suspended: 'no-credit',
  quota_exceeded: 'no-credit',
  overloaded: 'busy',
  rate_limit_exceeded: 'busy',
  too_many_waiting: 'busy',
}

const FAILURE_BY_STATUS: Record<number, Failure> = {
  400: 'bad-video',
  402: 'no-credit',
  413: 'too-long',
  422: 'bad-video',
  429: 'busy',
  503: 'busy',
}

type Call = RequestInit & { pool: Pool; limit?: number }

async function ask<Schema extends z.ZodType>(schema: Schema, path: string, { pool, limit = TIMEOUT_MS, ...init }: Call) {
  const response = await noted('signing')(`${SIGN_API}/v1${path}`, {
    ...init,
    headers: { authorization: `Bearer ${signSpeakKey(pool)}`, 'content-type': 'application/json', ...init.headers },
    signal: AbortSignal.timeout(limit),
    cache: 'no-store',
  }).catch((cause: unknown) => {
    throw new SigningError('offline', { cause })
  })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const code = problem.safeParse(body).data?.error.code ?? 'none'
    console.error(`sign-speak: ${init.method ?? 'GET'} ${path.split('/').slice(0, 3).join('/')} ${response.status} ${code}`)
    throw new SigningError(FAILURE_BY_CODE[code] ?? FAILURE_BY_STATUS[response.status] ?? 'unknown')
  }
  const checked = schema.safeParse(body)
  if (!checked.success) {
    console.error(`sign-speak: unexpected shape from ${path.split('/').slice(0, 3).join('/')}`)
    throw new SigningError('unknown')
  }
  return checked.data
}

const minted = z.object({
  client_secret: z.object({ value: z.string(), expires_at: z.number() }),
  ice_servers: livePass.shape.iceServers,
})

type NewPass = Pick<LivePass, 'secret' | 'expiresAt' | 'iceServers'>

const READS = {
  slr: {
    model: FINAL_MODEL,
    fps: READING_FPS,
    interim: { model: DRAFT_MODEL, rate_hz: DRAFTS_PER_SECOND },
  },
}

async function mint(session: { modalities: string[] } & Record<string, unknown>, pool: Pool): Promise<NewPass> {
  const { client_secret, ice_servers } = await ask(minted, '/realtime/client_secrets', {
    pool,
    method: 'POST',
    body: JSON.stringify({ expires_after_seconds: PASS_LIFETIME_S, session }),
  })
  return { secret: client_secret.value, expiresAt: client_secret.expires_at, iceServers: ice_servers }
}

/** For one signed turn. */
export const mintLivePass = ({ avatar, pool }: { avatar: boolean; pool: Pool }) =>
  mint({ modalities: avatar ? ['slr', 'slg'] : ['slr'], ...READS, ...(avatar && { slg: { quality: 'ultrafast' } }) }, pool)

/** For a whole call: it hears speech, reads signing and has the avatar sign, all on one line. */
export const mintCallPass = (pool: Pool, hint?: string) =>
  mint({ modalities: ['asr', 'slr', 'slg'], asr: { model: HEARING_MODEL, ...(hint && { hint }) }, ...READS, slg: { quality: 'ultrafast', avatar: READER_AVATAR, background: 'solid', background_color: READER_COLOUR } }, pool)

const VOICE_NAME = { higher: 'default-female', lower: 'default-male' } as const satisfies Record<Voice, string>
/** Says one answer aloud. The sound is passed straight on and never kept. */
export async function speak({ text, voice, pool }: { text: string; voice: Voice; pool: Pool }) {
  const response = await noted('signing')(`${SIGN_API}/v1/audio/speech`, {
    method: 'POST',
    headers: { authorization: `Bearer ${signSpeakKey(pool)}`, 'content-type': 'application/json' },
    body: JSON.stringify({ input: text, voice: VOICE_NAME[voice] }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  }).catch((cause: unknown) => {
    throw new SigningError('offline', { cause })
  })
  if (response.ok) return response
  const code = problem.safeParse(await response.json().catch(() => null)).data?.error.code ?? 'none'
  console.error(`sign-speak: speech ${response.status} ${code}`)
  throw new SigningError(FAILURE_BY_CODE[code] ?? FAILURE_BY_STATUS[response.status] ?? 'unknown')
}

const inAnotherLanguage = z.object({ text: z.string() })
/** Free, and outside the quota. English in, because that's what was read. */
export const translateText = async ({ text, to, pool }: { text: string; to: string; pool: Pool }) =>
  ask(inAnotherLanguage, '/text/translations', { pool, method: 'POST', body: JSON.stringify({ text, target_language: to, source_language: 'en' }) })

/** One piece that was read wrong, and what was really signed. */
export const correctPiece = ({ id, meant, pool }: { id: string; meant: string; pool: Pool }) =>
  ask(z.object({ id: z.string() }), '/feedback', { pool, method: 'POST', body: JSON.stringify({ segment_id: id, rating: 'bad', ...(meant && { correction: meant }) }) })

const translation = z.object({
  id: z.string(),
  status: z.enum(['queued', 'in_progress', 'completed', 'failed', 'canceled']),
  text: z.string().nullish(),
  confidence: z.number().nullish(),
  segments: words.shape.segments,
  error: z.object({ code: z.string() }).nullish(),
  usage: z.object({ input_seconds: z.number() }).nullish(),
})

type Recording = { bytes: Buffer; mimeType: string; key: string; reader: Reader; hint?: string; pool: Pool }

const MODEL_FOR: Record<Reader, string> = { careful: CHECK_MODEL, quick: FINAL_MODEL }

/** The same key and clip return the first job, so a retry never pays twice. */
export async function startReading({ bytes, mimeType, key, reader, hint, pool }: Recording) {
  const { id } = await ask(translation, '/sign/translations', {
    pool,
    limit: UPLOAD_TIMEOUT_MS,
    method: 'POST',
    headers: { 'idempotency-key': key },
    body: JSON.stringify({
      model: MODEL_FOR[reader],
      input: { data: bytes.toString('base64'), mime_type: mimeType },
      ...(hint && { hint }),
    }),
  })
  return { id }
}

export async function checkReading(id: string, pool: Pool) {
  const job = await ask(translation, `/sign/translations/${encodeURIComponent(id)}`, { pool })
  if (job.status === 'completed')
    return {
      status: 'done' as const,
      words: { text: job.text ?? '', confidence: job.confidence ?? null, segments: job.segments },
      seconds: job.usage?.input_seconds,
    }
  if (job.status === 'failed' || job.status === 'canceled') {
    const code = job.error?.code ?? job.status
    console.error(`sign-speak: a reading failed with ${code}`)
    return { status: 'failed' as const, failure: FAILURE_BY_CODE[code] ?? ('bad-video' as const) }
  }
  return { status: 'reading' as const }
}

const generation = translation.pick({ id: true, status: true, error: true, usage: true }).extend({ output: z.object({ url: z.url() }).nullish() })

/** Has the avatar sign one sentence. The same key returns the first film, so a retry never pays twice. */
export async function startFilm({ text, key, pool }: { text: string; key: string; pool: Pool }) {
  const { id } = await ask(generation, '/sign/generations', {
    pool,
    method: 'POST',
    headers: { 'idempotency-key': key },
    body: JSON.stringify({ model: AVATAR_MODEL, input: { text }, avatar: READER_AVATAR, size: '720p', background: 'solid', background_color: READER_COLOUR }),
  })
  return id
}

export async function checkFilm(id: string, pool: Pool) {
  const job = await ask(generation, `/sign/generations/${encodeURIComponent(id)}`, { pool })
  if (job.status === 'completed' && job.output) return { status: 'done' as const, url: job.output.url, seconds: job.usage?.input_seconds }
  if (job.status === 'failed' || job.status === 'canceled' || job.status === 'completed') {
    const code = job.error?.code ?? job.status
    console.error(`sign-speak: a film failed with ${code}`)
    return { status: 'failed' as const, failure: FAILURE_BY_CODE[code] ?? ('unknown' as const) }
  }
  return { status: 'working' as const }
}
