// One sentence, signed by the avatar, from asking for it to the finished film. Never logs the sentence.
import 'server-only'
import { createHash } from 'node:crypto'
import { FILM_EVERY_MS, FILM_WAIT_MS, SIGNING_S } from '@app/core/constants/reading'
import { SigningError } from '@app/core/signing/contract'
import { isKeptForJudges } from './account'
import { ledger } from './db'
import { type Who, readingId } from './ledger'
import { checkFilm, startFilm } from './sign-speak'

const secondsFor = (text: string) => Math.max(SIGNING_S.least, text.split(/\s+/).length * SIGNING_S.perWord)
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true })
  })

/** Starts the film, or picks up the one this person already asked for. */
async function jobFor(who: Who, id: string, text: string) {
  const books = ledger()
  const started = books.reading(id, who)?.job
  if (started) return started
  if (isKeptForJudges(who.pool)) throw new SigningError('day-used')
  const refused = books.startReading(id, who, secondsFor(text))
  if (refused) throw new SigningError(refused)
  const job = await startFilm({ text, key: `${id}.${books.reading(id, who)?.attempt ?? 0}`, pool: who.pool }).catch((error: unknown) => {
    books.readingDone(id, 0)
    throw error
  })
  books.keepJob(id, job)
  return job
}

export async function filmFor(who: Who, text: string, signal: AbortSignal) {
  const id = readingId(who, createHash('sha256').update(text).digest('hex').slice(0, 32), 'film')
  const job = await jobFor(who, id, text)
  const giveUpAt = Date.now() + FILM_WAIT_MS
  while (Date.now() < giveUpAt && !signal.aborted) {
    const film = await checkFilm(job, who.pool)
    if (film.status === 'failed') {
      ledger().readingFailed(id)
      throw new SigningError(film.failure)
    }
    if (film.status === 'done') {
      if (film.seconds !== undefined) ledger().readingDone(id, film.seconds)
      const file = await fetch(film.url, { signal, cache: 'no-store' }).catch((cause: unknown) => {
        throw new SigningError('offline', { cause })
      })
      if (!file.ok || !file.body) throw new SigningError('unknown')
      return file
    }
    await pause(FILM_EVERY_MS, signal)
  }
  throw new SigningError('too-slow')
}
