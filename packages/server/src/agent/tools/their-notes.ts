// Looks through what they keep in Kakite: notes, files, talks, and what's remembered about them.
import { fileNameOf } from '@kakite/core/kept/file'
import { lineOf } from '@kakite/core/memory/says'
import { bareName } from '@kakite/core/kept/thing'
import { and, desc, eq, ilike, ne, or, sql } from 'drizzle-orm'
import { db } from '../../db/index.ts'
import { jobs, things } from '../../db/schema.ts'
import { filesOf } from '../../files.ts'
import { linesWith } from '../../memory.ts'
import { text, tool } from '../tool.ts'
import type { Working } from '../working.ts'

const MOST_NOTES = 12,
  MOST_LOOKED_THROUGH = 200
const WHAT_THEY_KEEP = 'What you keep in Kakite'

export const theirNotes = tool({
  name: 'their_notes',
  description:
    "Look through what they've kept in Kakite, the files you made for them, and what you two talked about before. Empty for the newest ones.",
  takes: { looking_for: text },
  looks: true,
  isPrivate: true,
  gives: (output) => [withoutItsOwn(output)],
  run: async (job, call, args) => {
    const looking = String(args.looking_for ?? ''),
      [notes, files, talks, has] = await Promise.all([
        notesWith(job, looking),
        filesWith(job, looking),
        talksWith(job, looking),
        job.remembers(),
      ]),
      known = linesWith(has, looking)
        .slice(0, MOST_NOTES)
        .map((one) => job.texts.hide(lineOf(one)))
    await job.step(call.call_id, { says: WHAT_THEY_KEEP, stands: 'done', looks: true, source: WHAT_THEY_KEEP })
    return { notes, files, talks, ...(known.length && { you_remember: known }) }
  },
})

/** What Kakite answered before, and how it named a file, are its own words. An address in there was given by nobody. */
const ITS_OWN = new Set(['you_said', 'name'])
const withoutItsOwn = (output: string) =>
  JSON.stringify(JSON.parse(output, (key, is: unknown) => (ITS_OWN.has(key) ? undefined : is)))

async function notesWith(job: Working, looking: string) {
  const words = bareName(looking)
    .split(' ')
    .filter((one) => one.length > 2)
  const all = await db()
    .select({ words: things.words, at: things.madeAt })
    .from(things)
    .where(
      and(
        eq(things.owner, job.row.owner),
        eq(things.kind, 'note'),
        eq(things.gone, false),
        ...(words.length ? [or(...words.map((one) => ilike(things.words, `%${one}%`)))] : []),
      ),
    )
    .orderBy(desc(things.madeAt))
    .limit(MOST_NOTES)
  return all.map(({ words: its, at }) => ({
    on: at.toISOString().slice(0, 10),
    words: job.texts.hide(its).slice(0, 1_000),
  }))
}

/** What you two talked about, to go on in. */
async function talksWith(job: Working, looking: string) {
  const words = bareName(looking)
    .split(' ')
    .filter((one) => one.length > 2)
  const all = await db()
    .select()
    .from(jobs)
    .where(
      and(
        eq(jobs.owner, job.row.owner),
        eq(jobs.gone, false),
        ne(jobs.id, job.row.id),
        ...(words.length
          ? [
              or(
                ...words.map(
                  (one) =>
                    sql`(${jobs.asked} || ' ' || coalesce(${jobs.shows} ->> 'says', '') || ' ' || ${jobs.talked}::text) ilike ${`%${one}%`}`,
                ),
              ),
            ]
          : []),
      ),
    )
    .orderBy(desc(jobs.stoodAt))
    .limit(MOST_NOTES)
  return all.map(({ id, asked, talked, shows, stoodAt }) => ({
    id,
    on: stoodAt.toISOString().slice(0, 10),
    they_asked: job.texts.hide([asked, ...talked.slice(1).map((one) => one.asked)].join(' / ')).slice(0, 600),
    you_said: job.texts.hide(shows.says ?? '').slice(0, 400),
  }))
}

async function filesWith(job: Working, looking: string) {
  const words = bareName(looking)
      .split(' ')
      .filter((one) => one.length > 2),
    all = await filesOf(job.row.owner).some({ most: MOST_LOOKED_THROUGH })
  return all
    .filter(({ name, asked }) => !words.length || words.some((word) => bareName(`${name} ${asked}`).includes(word)))
    .slice(0, MOST_NOTES)
    .map(({ id, name, kind, madeAt, asked, outOf }) => ({
      id,
      name: fileNameOf({ name, kind }),
      on: madeAt.slice(0, 10),
      ...(outOf && { came_out_of: outOf }),
      they_asked: job.texts.hide(asked).slice(0, 200),
    }))
}
