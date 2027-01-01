// After a copy of the database was brought back: nothing from the past happens again, and nothing that was deleted since comes back. Run by `scripts/bring-back.sh`, once, before anybody comes in.
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { DISCONNECTED, FORGOTTEN } from './apps/connected.ts'
import { emptyCard } from './cards/row.ts'
import { db } from './db/index.ts'
import {
  cards,
  connected,
  deleted,
  fileBytes,
  files,
  jobs,
  noted,
  people,
  shared,
  sharedFilms,
  things,
} from './db/schema.ts'
import { FORGOTTEN_FILE } from './files.ts'
import { emptyJob } from './kept/jobs.ts'
import { restoreForgotten } from './memory.ts'
import { HALF_BACK } from './outside.ts'
import { takenBack } from './shared.ts'

/** So that every device asks for everything again, and what it gets counts as newer than what it has. */
const FURTHER = 1_000_000_000,
  MOST_AT_ONCE = 1_000
const ASKS_AGAIN = (may: ReturnType<typeof sql>) =>
  sql`jsonb_strip_nulls(jsonb_build_object('others', case when ${may} ->> 'others' = 'always' then 'ask' end, 'gone', case when ${may} ->> 'gone' = 'always' then 'ask' end))`
const LOOK_FIRST = 'Kakite was brought back from a copy. Look first if this already happened.'
/** What the list outside can say was deleted: `outside.ts`. */
export const LISTED = [
  'people',
  'things',
  'cards',
  'jobs',
  'files',
  'shared',
  'connected',
  'forgotten',
  'unlearned',
] as const
export type Gone = Partial<Record<(typeof LISTED)[number], string[]>>
/** Where each of them lies. People have a list of their own. */
const LIES_IN = { things, cards, jobs, files, shared, connected, forgotten: connected } as const

async function each(all: string[] = [], work: (ids: string[]) => Promise<{ rowCount: number | null }>) {
  let done = 0
  for (let i = 0; i < all.length; i += MOST_AT_ONCE) done += (await work(all.slice(i, i + MOST_AT_ONCE))).rowCount ?? 0
  return done
}

/** `gone`: what was deleted, thrown away or disconnected since the copy was made. Each goes the way it went the first time, and counts as deleted now. So it's in the next list too, and the same copy can be brought back twice. What this copy never knew is written down, for the next list and for a device that still has it. */
export async function settleAfterCopy(gone: Gone) {
  return db().transaction(async (tx) => {
    const many = async (what: ReturnType<typeof sql>) => (await tx.execute(what)).rowCount ?? 0
    await each(gone.people, (ids) =>
      tx
        .insert(deleted)
        .values(ids.map((person) => ({ person })))
        .onConflictDoUpdate({ target: deleted.person, set: { at: new Date() } }),
    )
    const did = {
      'people who deleted everything': await each(gone.people, (ids) =>
        tx.delete(people).where(inArray(people.id, ids)),
      ),
      'forgotten details protected': await restoreForgotten(tx, gone.unlearned, gone.things),
      // With a new name for this change: one that was made elsewhere without knowing about it can't undo it.
      'things deleted again':
        (await each(gone.things, (ids) =>
          tx
            .update(things)
            .set({
              gone: true,
              words: '',
              body: {},
              changedAt: new Date(),
              marks: sql`${things.marks} || gen_random_uuid()`,
            })
            .where(and(inArray(things.id, ids), eq(things.gone, false))),
        )) +
        (await each(gone.jobs, (ids) =>
          tx
            .update(jobs)
            .set({ ...emptyJob(), stands: 'stopped', from: sql`${jobs.from} - 'typed' - 'here'` })
            .where(and(inArray(jobs.id, ids), eq(jobs.gone, false))),
        )) +
        (await each(gone.files, async (ids) => {
          await tx.delete(fileBytes).where(inArray(fileBytes.id, ids))
          return tx
            .update(files)
            .set({ ...FORGOTTEN_FILE, goneAt: new Date() })
            .where(inArray(files.id, ids))
        })) +
        (await each(gone.shared, async (ids) => {
          await tx.delete(sharedFilms).where(inArray(sharedFilms.shared, ids))
          return tx
            .update(shared)
            .set(takenBack())
            .where(and(inArray(shared.id, ids), isNull(shared.goneAt)))
        })),
      'letters thrown away again': await each(gone.cards, (ids) =>
        tx
          .update(cards)
          .set({ ...emptyCard(), stands: 'gone', leavesAt: null, stoodAt: new Date() })
          .where(inArray(cards.id, ids)),
      ),
      'apps disconnected again':
        (await each(gone.connected, (ids) =>
          tx
            .update(connected)
            .set({ ...DISCONNECTED, stoodAt: new Date() })
            .where(and(inArray(connected.id, ids), eq(connected.gone, false))),
        )) +
        (await each(gone.forgotten, (ids) =>
          tx
            .update(connected)
            .set({ ...FORGOTTEN, stoodAt: new Date() })
            .where(and(inArray(connected.id, ids), eq(connected.gone, false))),
        )),
      // Whoever has an account can sign in again. A guest can't, so theirs stay: without it they'd lose what they made.
      'signed out': await many(
        sql`delete from sessions using people where people.id = sessions.person and not people.is_guest`,
      ),
      'codes to sign in': await many(sql`delete from codes`),
      // Also one that didn't go the first time: they may have sent it again since.
      // What went by itself may have been switched off since, and nobody knows by whom. So it asks again.
      'apps that ask again':
        (await many(
          sql`update ${connected} set trusts = '{}', may = may || ${ASKS_AGAIN(sql`may`)} where trusts <> '{}' or may ->> 'others' = 'always' or may ->> 'gone' = 'always'`,
        )) +
        (await many(
          sql`update ${people} set ways = jsonb_set(ways, '{apps}', ways -> 'apps' || ${ASKS_AGAIN(sql`ways -> 'apps'`)}) where ways #>> '{apps,others}' = 'always' or ways #>> '{apps,gone}' = 'always'`,
        )),
      'letters stopped': await many(
        sql`update ${cards} set stands = 'unsure', leaves_at = null, why = ${LOOK_FIRST}, stood_at = now() where stands in ('counting', 'sending', 'waiting', 'not-sent')`,
      ),
      // Also one that was stuck: they may have pressed "Try again" since, and then it was done. Whoever asks after what was stopped halfway marks what nobody knows.
      'jobs stopped': await many(
        sql`update ${jobs} set stands = 'stopped', wakes_at = null, held_by = null, held_until = now(), stood_at = now() where not gone and stands in ('going', 'waits', 'asking', 'stuck')`,
      ),
      // One that's ended is only said to be ended here, and nobody knows which were since. They make a new one with one press.
      'links to a talk ended': await many(sql`update talk_links set ended_at = now() where ended_at is null`),
      'live places freed': await many(sql`update used set open = false, live = false where open`),
    }
    for (const [what, table] of Object.entries(LIES_IN))
      await each(gone[what as keyof typeof LIES_IN], (ids) =>
        tx.execute(
          sql`insert into gone_since (id, what) select its.id, ${what} from unnest(${sql.param(ids)}::uuid[]) as its(id) where not exists (select 1 from ${table} where ${table.id} = its.id) on conflict (id) do update set at = now()`,
        ),
      )
    await tx.delete(noted).where(eq(noted.name, HALF_BACK))
    for (const table of [things, cards, jobs, connected, files, people])
      await tx.execute(sql`update ${table} set n = n + ${FURTHER}`)
    return did
  })
}
