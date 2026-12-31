// What's said in a file is written down by Sign-Speak, and that takes from their hour a day. Sign-Speak is played here; the hour is the real one.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { v7 as newId } from 'uuid'
import { eq, isNotNull, sql } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { used } from '../src/db/schema.ts'
import { signingHours } from '../src/limits.ts'
import { dropWanted, keepPiece, readingNow, settleReadings, startHearing } from '../src/signing.ts'
import { person } from './setup.ts'

process.env.SIGN_SPEAK_KEY_PUBLIC = process.env.SIGN_SPEAK_KEY_DEV = 'only-for-a-check'
type Asked = { method: string; path: string; body: unknown }
const real = globalThis.fetch,
  asked: Asked[] = []
let job: Record<string, unknown> = {},
  /** It says no, breaks, or never answers. */ goesWrong: (() => Response) | undefined,
  keepsFilms = false
globalThis.fetch = async (to, how) => {
  const url = new URL(String(to))
  if (url.hostname !== 'api.sign-speak.com') return real(to, how)
  const path = url.pathname.replace('/v1', ''),
    method = how?.method ?? 'GET'
  asked.push({
    method,
    path,
    body:
      how?.body instanceof FormData
        ? (how.body.get('file') as File).name
        : typeof how?.body === 'string'
          ? JSON.parse(how.body)
          : undefined,
  })
  if (method === 'DELETE') return Response.json({}, { status: keepsFilms ? 500 : 200 })
  if (path === '/audio/transcriptions' && goesWrong) return goesWrong()
  if (path.endsWith('/cancel')) {
    job = { status: 'canceled', usage: { input_seconds: 3 } }
    return Response.json({})
  }
  if (path.startsWith('/files'))
    return Response.json({ id: 'file_1', object: 'file', status: 'ready', duration_sec: 11 })
  return Response.json({ id: 'job_1', status: 'queued', ...(method === 'GET' && job) })
}
after(() => {
  globalThis.fetch = real
})

test('a voice message becomes words, takes its own seconds, and isn’t left there', async () => {
  const who = await person(),
    id = newId()
  await keepPiece(who, id, 0, Buffer.from('a voice'))
  await startHearing(who, { id, film: id, pieces: 1, type: 'audio/ogg', seconds: 14 })
  const wanted = asked.find(({ method, path }) => method === 'POST' && path === '/audio/transcriptions')
  assert.equal(asked.find(({ path }) => path === '/files')?.body, 'voice.ogg')
  assert.deepEqual(wanted?.body, { model: 'asr.1', input: { file_id: 'file_1' }, language: 'en' })
  assert.deepEqual(await readingNow(who, id), { now: 'reading' })
  job = { status: 'completed', text: ' Don’t come at three. ', usage: { input_seconds: 11 } }
  assert.deepEqual(await readingNow(who, id), { now: 'read', words: 'Don’t come at three.' })
  assert.equal((await signingHours()).people, 11)
  assert.ok(asked.some(({ method, path }) => method === 'DELETE' && path === '/files/file_1'))
})
test('when it can’t be heard nothing is counted, and nobody else can ask for it', async () => {
  const [who, other] = [await person(), await person()],
    id = newId()
  await keepPiece(who, id, 0, Buffer.from('noise'))
  await startHearing(who, { id, film: id, pieces: 1, type: 'audio/mp4', seconds: 14 })
  await assert.rejects(readingNow(other, id))
  job = { status: 'failed' }
  assert.deepEqual(await readingNow(who, id), { now: 'unreadable' })
  assert.equal((await signingHours()).people, 0)
})

const wants = async (
  who: Awaited<ReturnType<typeof person>>,
  id: string,
  type: 'audio/ogg' | 'audio/mp4' = 'audio/ogg',
) => {
  await keepPiece(who, id, 0, Buffer.from('a voice'))
  await startHearing(who, { id, film: id, pieces: 1, type, seconds: 14 })
}
const jobsAsked = () => asked.filter(({ method, path }) => method === 'POST' && path === '/audio/transcriptions').length
/** Everybody left a while ago. */
const later = () =>
  db()
    .update(used)
    .set({ seenAt: sql`now() - interval '2 minutes'` })
    .where(eq(used.open, true))

test('when no answer comes it stays counted, and asked again it’s the same one', async () => {
  const who = await person(),
    id = newId(),
    before = (await signingHours()).people
  job = {}
  goesWrong = () => {
    throw new TypeError('no answer')
  }
  await assert.rejects(wants(who, id))
  assert.equal((await signingHours()).people, before + 14)
  goesWrong = undefined
  asked.length = 0
  await wants(who, id)
  assert.ok(!asked.some(({ method, path }) => method === 'POST' && path === '/files'))
  await wants(who, id)
  assert.equal(jobsAsked(), 1)
  assert.equal((await signingHours()).people, before + 14)
  job = { status: 'completed', text: 'Hi.', usage: { input_seconds: 12 } }
  assert.deepEqual(await readingNow(who, id), { now: 'read', words: 'Hi.' })
  assert.equal((await signingHours()).people, before + 12)
})
test('a no is given back, and a film that can’t be deleted there isn’t forgotten', async () => {
  const who = await person(),
    id = newId(),
    before = (await signingHours()).people
  goesWrong = () => Response.json({ error: { code: 'insufficient_credits' } }, { status: 402 })
  keepsFilms = true
  await assert.rejects(wants(who, id))
  assert.equal((await signingHours()).people, before)
  assert.equal((await db().select().from(used).where(isNotNull(used.film))).length, 1)
  goesWrong = undefined
  keepsFilms = false
  job = {}
  await wants(who, id)
  assert.deepEqual(await readingNow(who, id), { now: 'reading' })
})
test('when they don’t want it any more it’s ended there, and only what it did is counted. Four of them don’t stop the fifth', async () => {
  const who = await person()
  for (let i = 0; i < 4; i += 1) {
    const one = newId()
    await keepPiece(who, one, 0, Buffer.from('a voice'))
    await dropWanted(who, one)
  }
  const id = newId()
  await settleReadings()
  job = {}
  await later()
  await settleReadings()
  const before = (await signingHours()).people
  await wants(who, id)
  await dropWanted(who, id)
  assert.ok(asked.some(({ path }) => path === '/audio/transcriptions/job_1/cancel'))
  await later()
  await settleReadings()
  assert.ok((await signingHours()).people < before + 14)
  assert.equal((await db().select().from(used).where(eq(used.id, id)))[0]?.amount, 3)
})
