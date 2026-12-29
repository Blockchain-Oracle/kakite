// Reading what people sign: a live line for each turn, and films when there isn't one. Time is always taken before, and given back after.
import { openAsBlob } from 'node:fs'
import { mkdir, readdir, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { and, eq, isNotNull, lt, or, sql } from 'drizzle-orm'
import { Fault } from '@kakite/core/faults'
import type { LineNews, LinePass, LineWanted, Reading, ReadingWanted } from '@kakite/core/signing/contract'
import { FILM_KEPT_BY_US_S, GONE_AFTER_S, LEAST_SECONDS, LONGEST_LINE_S, MOST_HINT, MOST_PIECES, PASS_LASTS_S, PIECE_BYTES, SECONDS_AHEAD } from '@kakite/core/signing/numbers'
import type { Signer } from '@kakite/core/ways'
import { db } from './db/index.ts'
import { used } from './db/schema.ts'
import { env } from './env.ts'
import { amountOf, giveBack, goOn, signingLeft, take, uptoLastWord, type Asker } from './limits.ts'
import { deleteFilm, giveFilm, hangUp, howIsReading, newSecret, readFilm } from './sign-speak.ts'
import { known } from './people.ts'
import { MOST_KNOWN, ofKinds } from './things.ts'

type Somebody = { id: string; guest: boolean }
const asker = ({ id, guest }: Somebody): Asker => ({ id, guest, test: env.testing })

/** Making a pass takes Sign-Speak seconds. So one is made when somebody opens Kakite, and it's ready when they lift their hands. It costs nothing. */
type Pass = ReturnType<typeof newSecret>
/** One for each signer, because who signs back is fixed when it's made. */
const ready = new Map<Signer, { pass: Pass; at: number }>()
const PASS_IS_FRESH_MS = (PASS_LASTS_S / 2) * 1_000

function passFor(signer: Signer) {
  const before = ready.get(signer)
  if (before && Date.now() - before.at < PASS_IS_FRESH_MS) return before.pass
  const mine = { pass: newSecret(signer), at: Date.now() }
  ready.set(signer, mine)
  mine.pass.catch(() => { if (ready.get(signer) === mine) ready.delete(signer) })
  return mine.pass
}
/** One pass opens one call, so nobody else gets this one. */
function takePass(signer: Signer) {
  const pass = passFor(signer)
  ready.delete(signer)
  return pass
}

export async function leftFor(who: Somebody) {
  const left = await signingLeft(asker(who), LEAST_SECONDS)
  if (left.left >= LEAST_SECONDS) void known(who.id).then(({ ways }) => passFor(ways.signer)).catch(() => {}) // Then it's made when they sign.
  return left
}

/* ---------- the live line ---------- */

export async function openLine(who: Somebody, { signer }: LineWanted): Promise<LinePass> {
  const id = await take(asker(who), 'signing', SECONDS_AHEAD, { live: true, least: LEAST_SECONDS })
  try {
    const [secret, left, theirs] = await Promise.all([takePass(signer), signingLeft(asker(who), LEAST_SECONDS), amountOf(id)])
    // What was just taken for this line is theirs to use. Near the end of their day that's less than usual.
    return { id, ...secret, left: left.left + theirs }
  } catch (error) {
    await giveBack(id, who.id, 0)
    throw error
  }
}

export async function lineNews(who: Somebody, id: string, { now, seconds, call }: LineNews) {
  if (now === 'here') {
    const left = await goOn(id, asker(who), seconds, call)
    if (!left) throw new Fault('places-taken')
    return left
  }
  await giveBack(id, who.id, seconds)
  return leftFor(who)
}

/** Apps that went away without a word, and lines that have gone on for too long. Sign-Speak would hold their place for 25 seconds, and there are only two. */
export async function hangUpLost() {
  const lost = await db().update(used).set({ open: false, amount: uptoLastWord })
    .where(and(eq(used.live, true), eq(used.open, true), isNotNull(used.theirs), or(lt(used.seenAt, sql`now() - ${`${GONE_AFTER_S} seconds`}::interval`), lt(used.at, sql`now() - ${`${LONGEST_LINE_S} seconds`}::interval`)))).returning({ call: used.theirs })
  await Promise.all(lost.map(({ call }) => hangUp(call!)))
  return lost.length
}

/* ---------- films, in pieces, only for as long as it takes to hand them on ---------- */

const FILMS = join(tmpdir(), 'kakite-films')
const MOST_FILMS_EACH = 4
const folderOf = (person: string, film: string) => join(FILMS, person, film)

const inside = (...path: string[]): Promise<string[]> => readdir(join(FILMS, ...path)).catch(() => [])

export async function keepPiece({ id: person }: Somebody, film: string, piece: number, bytes: Buffer) {
  if (piece >= MOST_PIECES || bytes.length === 0 || bytes.length > PIECE_BYTES) throw new Fault('not-understood')
  const theirs = await inside(person)
  if (!theirs.includes(film) && theirs.length >= MOST_FILMS_EACH) throw new Fault('too-fast')
  await mkdir(folderOf(person, film), { recursive: true, mode: 0o700 })
  await writeFile(join(folderOf(person, film), String(piece)), bytes, { mode: 0o600 })
}

const dropFilm = (person: string, film: string) => rm(folderOf(person, film), { recursive: true, force: true })

async function wholeFilm(person: string, film: string, pieces: number, type: string) {
  try {
    return new Blob(await Promise.all(Array.from({ length: pieces }, (_, piece) => openAsBlob(join(folderOf(person, film), String(piece))))), { type })
  } catch (error) { throw new Fault('film-gone', error) }
}

/** What our server still has of films nobody asked about any more. Only the web program can do this: the live one has a disk of its own. */
export async function dropOldFilms(now = Date.now()) {
  for (const person of await inside()) {
    for (const film of await inside(person)) {
      const { mtimeMs } = await stat(folderOf(person, film)).catch(() => ({ mtimeMs: now }))
      if (now - mtimeMs > FILM_KEPT_BY_US_S * 1_000) await dropFilm(person, film)
    }
    // Only when it's empty.
    await rmdir(join(FILMS, person)).catch(() => {})
  }
}

export const dropFilmsOf = (person: string) => rm(join(FILMS, person), { recursive: true, force: true })

/* ---------- reading a film ---------- */

const mine = (id: string, person: string) => and(eq(used.id, id), eq(used.person, person))
/** Asked twice at the same moment, the second waits for the first. There's one web program, so this is enough. */
const starting = new Map<string, Promise<void>>()

export async function startReading(who: Somebody, wanted: ReadingWanted) {
  const now = starting.get(wanted.id) ?? start(who, wanted).finally(() => starting.delete(wanted.id))
  starting.set(wanted.id, now)
  await now
}

async function start(who: Somebody, { id, film, pieces, type, seconds, careful, hint }: ReadingWanted) {
  const [before] = await db().select({ theirs: used.theirs }).from(used).where(eq(used.id, id))
  if (before?.theirs) return
  // An earlier try broke off halfway.
  if (before) await dropReading(who, id)
  const whole = await wholeFilm(who.id, film, pieces, type)
  await take(asker(who), 'signing', Math.ceil(seconds), { id })
  try {
    const file = await giveFilm(whole, type, seconds, (named) => db().update(used).set({ film: named }).where(mine(id, who.id)))
    const theirs = await readFilm({ key: id, file, careful, hint: hint ?? (await namesOf(who.id)) })
    await db().update(used).set({ theirs }).where(mine(id, who.id))
    // Sign-Speak has it now, so we don't need it any more.
    await dropFilm(who.id, film)
  } catch (error) {
    await dropReading(who, id)
    throw error
  }
}

/** The names they use, so the one who reads can look for them. */
async function namesOf(person: string) {
  const names = (await ofKinds(person, ['word'], MOST_KNOWN)).map(({ words }) => words)
  let long = 0
  return names.filter((name) => (long += name.length + 2) <= MOST_HINT).join(', ') || undefined
}

/** Nothing was read, so nothing is counted, and it can be asked for again. */
async function dropReading(who: Somebody, id: string) {
  await forgetFilmThere(id)
  await db().delete(used).where(mine(id, who.id))
}

export async function readingNow(who: Somebody, id: string): Promise<Reading> {
  const [row] = await db().select({ theirs: used.theirs, live: used.live }).from(used).where(mine(id, who.id))
  if (!row || row.live) throw new Fault('not-yours')
  if (!row.theirs) return { now: 'reading' }
  const { seconds, ...reading } = { seconds: undefined, ...(await howIsReading(row.theirs)) }
  if (reading.now === 'reading') return reading
  await giveBack(id, who.id, reading.now === 'read' ? (seconds ?? 0) : 0)
  await forgetFilmThere(id)
  return reading.now === 'read' ? { now: 'read', words: reading.words } : { now: 'unreadable' }
}

/** Asks Sign-Speak to delete its copy. When it doesn't answer, the name stays here, and it's asked again later. */
async function forgetFilmThere(id: string) {
  const [row] = await db().select({ film: used.film }).from(used).where(eq(used.id, id))
  if (row?.film && (await deleteFilm(row.film))) await db().update(used).set({ film: null }).where(eq(used.id, id))
}

/** Films at Sign-Speak that nobody came back for. */
export async function forgetOldFilmsThere() {
  const old = await db().select({ id: used.id }).from(used).where(and(isNotNull(used.film), or(eq(used.open, false), lt(used.at, sql`now() - ${`${FILM_KEPT_BY_US_S} seconds`}::interval`))))
  for (const { id } of old) await forgetFilmThere(id)
}
