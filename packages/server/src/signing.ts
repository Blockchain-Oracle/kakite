// Reading what people sign: a live line for each turn, and films when there isn't one. Time is always taken before, and given back after.
import { openAsBlob } from 'node:fs'
import { mkdir, readdir, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { and, eq, isNotNull, isNull, lt, or, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { Fault } from '@kakite/core/faults'
import type {
  HearingWanted,
  LineNews,
  LinePass,
  LineWanted,
  Reading,
  ReadingWanted,
} from '@kakite/core/signing/contract'
import {
  FILM_KEPT_BY_US_S,
  GONE_AFTER_S,
  LEAST_SECONDS,
  LONGEST_LINE_S,
  MOST_HINT,
  MOST_PIECES,
  PASS_LASTS_S,
  PIECE_BYTES,
  SECONDS_AHEAD,
} from '@kakite/core/signing/numbers'
import type { Signer } from '@kakite/core/ways'
import { db } from './db/index.ts'
import { used } from './db/schema.ts'
import { env } from './env.ts'
import { amountOf, giveBack, goOn, signingLeft, take, uptoLastWord, type Asker } from './limits.ts'
import {
  askAboutFilm,
  deleteFilm,
  endJob,
  giveFilm,
  hangUp,
  hearSound,
  howIs,
  lookedAt,
  neverBegan,
  newSecret,
  readFilm,
} from './sign-speak.ts'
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
  mine.pass.catch(() => {
    if (ready.get(signer) === mine) ready.delete(signer)
  })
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
  if (left.left >= LEAST_SECONDS)
    void known(who.id)
      .then(({ ways }) => passFor(ways.signer))
      .catch(() => {}) // Then it's made when they sign.
  return left
}

/* ---------- the live line ---------- */

export async function openLine(who: Somebody, { signer }: LineWanted): Promise<LinePass> {
  const id = await take(asker(who), 'signing', SECONDS_AHEAD, { live: true, least: LEAST_SECONDS })
  try {
    const [secret, left, theirs] = await Promise.all([
      takePass(signer),
      signingLeft(asker(who), LEAST_SECONDS),
      amountOf(id),
    ])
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
  const lost = await db()
    .update(used)
    .set({ open: false, amount: uptoLastWord })
    .where(
      and(
        eq(used.live, true),
        eq(used.open, true),
        isNotNull(used.theirs),
        or(
          lt(used.seenAt, sql`now() - ${`${GONE_AFTER_S} seconds`}::interval`),
          lt(used.at, sql`now() - ${`${LONGEST_LINE_S} seconds`}::interval`),
        ),
      ),
    )
    .returning({ call: used.theirs })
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
    return new Blob(
      await Promise.all(
        Array.from({ length: pieces }, (_, piece) => openAsBlob(join(folderOf(person, film), String(piece)))),
      ),
      { type },
    )
  } catch (error) {
    throw new Fault('film-gone', error)
  }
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

/* ---------- reading a film, and hearing a sound ---------- */

const mine = (id: string, person: string) => and(eq(used.id, id), eq(used.person, person))
/** Whoever still wants it asks twice a second. */
const NOBODY_ASKED_FOR = '40 seconds'
/** Asked twice at the same moment, the second waits for the first. There's one web program, so this is enough. */
const starting = new Map<string, Promise<void>>()

type Wanted = {
  id: string
  film: string
  pieces: number
  type: string
  seconds: number
  /** Asks for it, and gives back its name there. */ asks: (file: string) => Promise<string>
}
async function started(who: Somebody, wanted: Wanted) {
  const now = starting.get(wanted.id) ?? start(who, wanted).finally(() => starting.delete(wanted.id))
  starting.set(wanted.id, now)
  await now
}
export const startReading = (who: Somebody, { careful, hint, ...wanted }: ReadingWanted) =>
  started(who, {
    ...wanted,
    asks: async (file) => readFilm({ key: wanted.id, file, careful, hint: hint ?? (await namesOf(who.id)) }),
  })
/** A voice message or a video of theirs. It takes from their signing, because Sign-Speak counts it like that. */
export const startHearing = (who: Somebody, wanted: HearingWanted) =>
  started(who, { ...wanted, asks: async (file) => hearSound({ key: wanted.id, file, hint: await namesOf(who.id) }) })

async function start(who: Somebody, { id, film, pieces, type, seconds, asks }: Wanted) {
  try {
    const [before] = await db()
      .select({ person: used.person, theirs: used.theirs, film: used.film })
      .from(used)
      .where(eq(used.id, id))
    if (before && before.person !== who.id) throw new Fault('not-yours')
    // It's going on already. Only our answer got lost on the way.
    if (before?.theirs) return
    let file = before?.film
    if (!file) {
      const whole = await wholeFilm(who.id, film, pieces, type)
      // An earlier try broke off halfway.
      if (before) await dropReading(who, id)
      await take(asker(who), 'signing', Math.ceil(seconds), { id })
      try {
        file = await giveFilm(whole, type, seconds, (named) =>
          db().update(used).set({ film: named }).where(mine(id, who.id)),
        )
      } catch (error) {
        await dropReading(who, id)
        throw error
      }
    }
    // From here on Sign-Speak may have begun, even when no answer comes. So it stays counted, and asked again with the same film under the same name it's the same one.
    try {
      if (before?.film) await lookedAt(await askAboutFilm(file), seconds)
      await db()
        .update(used)
        .set({ theirs: await asks(file) })
        .where(mine(id, who.id))
    } catch (error) {
      if (neverBegan(error)) await dropReading(who, id)
      throw error
    }
  } finally {
    // It's sent again with every try.
    await dropFilm(who.id, film).catch(() => {})
  }
}

/** The names they use, so whoever reads or hears can look for them. */
async function namesOf(person: string) {
  const names = (await ofKinds(person, ['word'], MOST_KNOWN)).map(({ words }) => words)
  let long = 0
  return names.filter((name) => (long += name.length + 2) <= MOST_HINT).join(', ') || undefined
}

/** Nothing was read, so nothing is counted, and it can be asked for again. */
async function dropReading(who: Somebody, id: string) {
  await forgetFilmThere(id)
  const gone = await db()
    .delete(used)
    .where(and(mine(id, who.id), isNull(used.film)))
    .returning({ id: used.id })
  // Sign-Speak still has the film. Its name is kept somewhere else, so that's asked for again, and this one can begin anew.
  if (!gone.length) await db().update(used).set({ id: newId(), amount: 0, open: false }).where(mine(id, who.id))
}

/** They don't want it any more. It's ended there too, and what it did until then is counted by `settleReadings`. */
export async function dropWanted(who: Somebody, id: string) {
  await starting.get(id)?.catch(() => {})
  await dropFilm(who.id, id)
  const [row] = await db()
    .select({ theirs: used.theirs })
    .from(used)
    .where(and(mine(id, who.id), eq(used.open, true), eq(used.live, false)))
  if (row?.theirs) await endJob(row.theirs)
}

export async function readingNow(who: Somebody, id: string): Promise<Reading> {
  const [row] = await db().select({ theirs: used.theirs, live: used.live }).from(used).where(mine(id, who.id))
  if (!row || row.live) throw new Fault('not-yours')
  if (!row.theirs) return { now: 'reading' }
  const its = await settled(who.id, id, row.theirs)
  return its.now === 'read'
    ? { now: 'read', words: its.words, ...(its.segments && { segments: its.segments }) }
    : { now: its.now }
}
/** How far it is. When it's over, only what was really used stays counted. */
async function settled(person: string, id: string, theirs: string) {
  const its = await howIs(theirs)
  if (its.now === 'reading') return its
  await giveBack(id, person, its.seconds)
  await forgetFilmThere(id)
  return its
}
/** Films nobody came back for: they closed the page, or don't want it any more. */
export async function settleReadings() {
  const lost = await db()
    .select({ id: used.id, person: used.person, theirs: used.theirs })
    .from(used)
    .where(
      and(
        eq(used.service, 'sign-speak'),
        eq(used.open, true),
        eq(used.live, false),
        isNotNull(used.theirs),
        lt(used.seenAt, sql`now() - ${NOBODY_ASKED_FOR}::interval`),
      ),
    )
  for (const { id, person, theirs } of lost) if (person && theirs) await settled(person, id, theirs).catch(() => {})
}

/** Asks Sign-Speak to delete its copy. When it doesn't answer, the name stays here, and it's asked again later. */
async function forgetFilmThere(id: string) {
  const [row] = await db().select({ film: used.film }).from(used).where(eq(used.id, id))
  if (row?.film && (await deleteFilm(row.film))) await db().update(used).set({ film: null }).where(eq(used.id, id))
}

/** Films at Sign-Speak that nobody came back for. */
export async function forgetOldFilmsThere() {
  const old = await db()
    .select({ id: used.id })
    .from(used)
    .where(
      and(
        isNotNull(used.film),
        or(eq(used.open, false), lt(used.at, sql`now() - ${`${FILM_KEPT_BY_US_S} seconds`}::interval`)),
      ),
    )
  for (const { id } of old) await forgetFilmThere(id)
}
