// "Get a copy of everything": one .zip with all we have about somebody in plain words, and their files as they are.
import { and, asc, eq, isNull, ne, sql } from 'drizzle-orm'
import { permissions } from '@kakite/core/apps/app'
import { Fault } from '@kakite/core/faults'
import { cleanName, fileNameOf } from '@kakite/core/kept/file'
import { MICROS_IN_A_DOLLAR } from '@kakite/core/limits'
import { USUAL_WAYS } from '@kakite/core/ways'
import { db } from './db/index.ts'
import {
  accounts,
  cards,
  connected,
  files,
  jobs,
  joined,
  people,
  putAway,
  sessions,
  shared,
  sharedFilms,
  talkLinks,
  things,
  unlearned,
  used,
} from './db/schema.ts'
import { env } from './env.ts'
import { filesOf } from './files.ts'
import { zipOf, type InZip } from './zip.ts'

const WORDS = 'everything.json',
  LEFT_OUT = 'Not in here.txt'
/** The format itself ends at 4 GB. Films are the only thing that could ever come near it. One that doesn't fit any more is still at its address. */
const MOST_FILM_BYTES = 3_500_000_000

/** Two can have the same name, and then the second one gets a number. That one can be taken as well. */
function namer() {
  const taken = new Set<string>()
  return (folder: string, name: string) => {
    let as = `${folder}/${name}`
    for (let many = 2; taken.has(as.toLowerCase()); many += 1)
      as = `${folder}/${name.replace(/(\.\w+)?$/, ` (${many})$1`)}`
    taken.add(as.toLowerCase())
    return as
  }
}
const dayOf = (at: Date) => at.toISOString().slice(0, 10)
/** What it read for a job, without what only a machine can read. */
const readable = (heard: Record<string, unknown>[]) =>
  heard.filter(({ type }) => type !== 'reasoning').map(({ encrypted_content: _, id: __, ...item }) => item)

/** Everything in it is from the same moment. A check looks if every table is in it: `everything.test.ts`. */
export async function everythingOf(person: string) {
  return db().transaction(
    async (tx) => {
      const [who] = await tx.select().from(people).where(eq(people.id, person))
      if (!who) throw new Fault('who-is-this')
      const nameFor = namer()
      const { body, words: called, kind: sort, madeAt: since, changedAt } = things,
        live = and(eq(things.owner, person), eq(things.gone, false))
      // A talk can be a whole evening, and what it read for a job a whole book. So each of those is a file of its own, and never all of them in memory at once.
      const theirs = await tx
        .select({ kind: sort, words: called, body, madeAt: since, changedAt })
        .from(things)
        .where(and(live, ne(things.kind, 'talk')))
        .orderBy(asc(things.madeAt))
      const kept = (
        await tx
          .select({ id: things.id, words: called, madeAt: since, changedAt })
          .from(things)
          .where(and(live, eq(things.kind, 'talk')))
          .orderBy(asc(things.madeAt))
      ).map((talk) => ({ ...talk, as: nameFor('talks', `${dayOf(talk.madeAt)} ${cleanName(talk.words)}.json`) }))
      const asked = (
        await tx
          .select({
            id: jobs.id,
            asked: jobs.asked,
            talked: jobs.talked,
            saidSince: jobs.saidSince,
            from: jobs.from,
            steps: jobs.steps,
            shows: jobs.shows,
            stands: jobs.stands,
            madeAt: jobs.madeAt,
            hasRead: sql<boolean>`jsonb_array_length(${jobs.heard}) > 0`,
          })
          .from(jobs)
          .where(and(eq(jobs.owner, person), eq(jobs.gone, false)))
          .orderBy(asc(jobs.madeAt))
      ).map((job) => ({
        ...job,
        as: job.hasRead ? nameFor('read', `${dayOf(job.madeAt)} ${cleanName(job.asked)}.json`) : undefined,
      }))
      // Emails that were put away today, by the numbers Gmail has for them. After a day nobody knows them any more.
      const away = await tx
        .select({ job: putAway.job, ids: putAway.ids })
        .from(putAway)
        .innerJoin(jobs, eq(putAway.job, jobs.id))
        .where(and(eq(jobs.owner, person), eq(jobs.gone, false)))
      const out = await tx
        .select()
        .from(cards)
        .where(and(eq(cards.owner, person), ne(cards.words, '')))
        .orderBy(asc(cards.madeAt))
      const apps = await tx
        .select()
        .from(connected)
        .where(and(eq(connected.owner, person), eq(connected.gone, false)))
        .orderBy(asc(connected.madeAt))
      const made = (
        await tx
          .select()
          .from(files)
          .where(and(eq(files.owner, person), eq(files.gone, false)))
          .orderBy(asc(files.madeAt))
      ).map((file) => ({ ...file, as: nameFor('files', fileNameOf(file)) }))
      const thrown = await tx
        .select({ name: files.name, goneAt: files.goneAt })
        .from(files)
        .where(and(eq(files.owner, person), eq(files.gone, true), ne(files.name, '')))
        .orderBy(asc(files.goneAt))
      const links = await tx
        .select()
        .from(shared)
        .where(and(eq(shared.owner, person), isNull(shared.goneAt)))
        .orderBy(asc(shared.madeAt))
      let room = MOST_FILM_BYTES
      const allFilms = await tx
        .select({
          link: shared.id,
          code: shared.code,
          part: sharedFilms.part,
          size: sql<number>`length(${sharedFilms.film})`,
        })
        .from(sharedFilms)
        .innerJoin(shared, eq(shared.id, sharedFilms.shared))
        .where(and(eq(shared.owner, person), isNull(shared.goneAt)))
        .orderBy(asc(shared.madeAt), asc(sharedFilms.part))
      const films = allFilms.filter(({ size }) => {
          const fits = size <= room
          if (fits) room -= size
          return fits
        }),
        leftOut = [
          ...new Set(allFilms.filter((one) => !films.includes(one)).map(({ code }) => `${env.address}/s/${code}`)),
        ]
      const talks = await tx.select().from(talkLinks).where(eq(talkLinks.owner, person)).orderBy(asc(talkLinks.madeAt))
      const here = await tx.select().from(sessions).where(eq(sessions.userId, person)).orderBy(asc(sessions.createdAt))
      const others = await tx.select({ email: joined.email }).from(joined).where(eq(joined.now, person)),
        ways = await tx.select().from(accounts).where(eq(accounts.userId, person))
      const spent = await tx.select().from(used).where(eq(used.person, person)).orderBy(asc(used.at)),
        alsoOpenedBy = others.flatMap(({ email }) => (email ? [email] : []))
      // Only how many: what they were can't be read by anybody, us neither.
      const forgotten = await tx.$count(unlearned, eq(unlearned.owner, person))
      const words = {
        you: {
          name: who.isAnonymous ? null : who.name,
          email: who.isAnonymous ? null : who.email,
          ...(alsoOpenedBy.length > 0 && { alsoOpenedBy }),
          since: who.createdAt,
          ways: { ...USUAL_WAYS, ...who.ways, apps: permissions(who.ways.apps ?? USUAL_WAYS.apps) },
        },
        things: theirs.map(({ kind, words: says, body: its, madeAt, changedAt: at }) => ({
          kind,
          words: says,
          ...its,
          madeAt,
          changedAt: at,
        })),
        talks: kept.map(({ as, words: says, madeAt, changedAt: at }) => ({
          file: as,
          words: says,
          madeAt,
          changedAt: at,
        })),
        ...(forgotten > 0 && { neverLearnedAgain: forgotten }),
        apps: apps.map(({ name, who: its, called: theirName, stands, may, uses, trusts, address, madeAt }) => ({
          name,
          as: its,
          called: theirName,
          stands,
          may,
          uses,
          onlyLooks: Object.keys(trusts),
          address,
          madeAt,
        })),
        asked: asked.map(
          ({ id, asked: says, talked, saidSince, from: { typed, saw }, steps, shows, stands, madeAt, as }) => ({
            asked: says,
            ...(away.some(({ job }) => job === id) && {
              emailsPutAway: away.flatMap(({ job, ids }) => (job === id ? ids : [])),
            }),
            ...(typed && { inTheBox: typed }),
            ...(saw && { shown: saw }),
            ...(saidSince.length > 0 && { alsoSaid: saidSince }),
            ...(as && { itReadToday: as }),
            ...(talked.length > 0 && {
              talked: talked.map(({ asked: then, says: said, rows, links: from, at }) => ({
                asked: then,
                said,
                rows,
                from,
                at,
              })),
            }),
            done: steps.map(({ says: did, app, stands: how, link }) => ({ says: did, app, stands: how, link })),
            stands,
            question: shows.question,
            said: shows.says,
            rows: shows.rows,
            others: shows.others,
            offered: shows.next,
            links: shows.links,
            from: shows.looked,
            madeAt,
          }),
        ),
        sent: out
          .filter((row) => row.place.forgotten !== true)
          .map(
            ({
              does,
              to,
              about,
              more,
              words: says,
              answers,
              app,
              account,
              stands,
              why,
              link,
              draft,
              madeAt,
              stoodAt,
            }) => ({
              does,
              to,
              about,
              more,
              words: says,
              otherWords: answers,
              app,
              from: account,
              stands,
              why,
              link,
              inDrafts: draft?.link,
              madeAt,
              stoodAt,
            }),
          ),
        made: made.map(({ as, size, asked: says, open, outOf, madeAt }) => ({
          file: as,
          size,
          asked: says,
          open,
          outOf,
          madeAt,
        })),
        thrownAwayToday: thrown.map(({ name, goneAt }) => ({ name, at: goneAt })),
        links: links.map(({ code, parts, of, madeAt }) => ({
          address: `${env.address}/s/${code}`,
          words: parts.map(({ says }) => says).join(' '),
          of,
          madeAt,
        })),
        talkLinks: talks.map(({ code, madeAt, endedAt }) => ({ address: `${env.address}/t/${code}`, madeAt, endedAt })),
        signedIn: {
          with: ways.map(({ providerId }) => providerId),
          on: here.map(({ userAgent, createdAt, updatedAt }) => ({
            device: userAgent,
            since: createdAt,
            lastSeen: updatedAt,
          })),
        },
        // Seconds of signing, speaking and calls. For thinking, what it cost in dollars.
        used: spent.map(({ service, use, amount, micros, at }) => ({
          service,
          use,
          ...(use === 'thinking' ? { dollars: micros / MICROS_IN_A_DOLLAR } : { seconds: amount }),
          at,
        })),
      }
      return {
        words,
        leftOut,
        talks: kept.map(({ id, as }) => ({ id, as })),
        read: asked.flatMap(({ id, as }) => (as ? [{ id, as }] : [])),
        made: made.map(({ id, as }) => ({ id, as })),
        films: films.map(({ link, code, part }) => ({ link, part, as: `signed/${code}-${part + 1}.mp4` })),
      }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}

const asWords = (what: unknown) => Buffer.from(JSON.stringify(what, null, 2))
/** One file at a time, so never all of them in memory. One that was deleted since isn't in it any more. When one can't be read, the whole of it breaks off: a copy with a hole in it would look fine. */
async function* inIt(
  person: string,
  { words, leftOut, talks, read, made, films }: Awaited<ReturnType<typeof everythingOf>>,
): AsyncGenerator<InZip> {
  if (leftOut.length)
    yield {
      name: LEFT_OUT,
      bytes: Buffer.from(
        `This copy is as big as a .zip can be, so these signed films aren’t in it, or not whole. You can still open each at its address:\n\n${leftOut.join('\n')}\n`,
      ),
    }
  yield { name: WORDS, bytes: asWords(words) }
  for (const { id, as } of talks) {
    const [its] = await db()
      .select({ words: things.words, body: things.body })
      .from(things)
      .where(and(eq(things.id, id), eq(things.gone, false)))
    if (its) yield { name: as, bytes: asWords({ words: its.words, ...its.body }) }
  }
  for (const { id, as } of read) {
    const [its] = await db()
      .select({ heard: jobs.heard })
      .from(jobs)
      .where(and(eq(jobs.id, id), eq(jobs.gone, false)))
    if (its) yield { name: as, bytes: asWords(readable(its.heard)) }
  }
  for (const { id, as } of made) {
    const its = await filesOf(person)
      .part(id, 'whole')
      .catch((error: unknown) => {
        if (error instanceof Fault && error.code === 'not-yours') return undefined
        throw error
      })
    if (its) yield { name: as, bytes: its.bytes }
  }
  for (const { link, part, as } of films) {
    const [its] = await db()
      .select({ film: sharedFilms.film })
      .from(sharedFilms)
      .where(and(eq(sharedFilms.shared, link), eq(sharedFilms.part, part)))
    if (its) yield { name: as, bytes: its.film }
  }
}
/** Only as fast as it's taken, and it ends when they stop taking it. */
export async function copyOf(person: string) {
  const all = zipOf(inIt(person, await everythingOf(person)))
  return new ReadableStream<Uint8Array>({
    async pull(to) {
      const { value, done } = await all.next()
      if (done) to.close()
      else to.enqueue(value)
    },
    async cancel() {
      await all.return(undefined)
    },
  })
}
