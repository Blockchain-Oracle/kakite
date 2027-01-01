// What lies there and waits: in the app's own drafts too, and what's forgotten of it after a day.
import { emptyCard, MOST_TRIES, stillThere, type Row, HERE, WAITS, printOf } from './row.ts'
import { itsTurn } from './turn.ts'
import { leaving, going, isStopping } from './out.ts'
import { UNDROP_WITHIN_MS, type Detail } from '@kakite/core/cards/card'
import { and, eq, inArray, or, sql } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { cards } from '../db/schema.ts'
import { WAYS_OUT, type Ways } from '../ways-out.ts'

const A_DAY_ON: Detail[] = [
  { name: 'Also there', is: 'This is from another day, so I don’t keep what else stood there. Look there first.' },
]
/** The same for every other one, a day later: thrown away, waiting, or nobody knows how it went. A yes from before that doesn't count any more, because they'd say it to something they can't see. */
export async function forgetWhatStoodThere() {
  const old = await db()
    .select({ id: cards.id })
    .from(cards)
    .where(
      and(
        eq(cards.way, HERE),
        inArray(cards.stands, [...WAITS, 'gone', 'unsure']),
        sql`${cards.more} not in ('[]'::jsonb, ${JSON.stringify(A_DAY_ON)}::jsonb)`,
        sql`${cards.stoodAt} < now() - interval '1 day'`,
      ),
    )
    .limit(MOST_OLD)
  for (const { id } of old)
    await itsTurn(id, async ({ of, write }) => {
      const row = await of(id)
      if (row.stands !== 'counting' && row.stands !== 'sending')
        await write(id, { more: A_DAY_ON, print: printOf({ ...row, more: A_DAY_ON }) })
    })
}
/** Each time it looks. */
const MOST_OLD = 200
const EMPTY = sql`(${cards.words} = '' and ${cards.place} - 'at' - 'as' = '{}'::jsonb and (${stillThere} or (${cards.place} = '{}'::jsonb and ${cards.draft} is null)))`
const FOR_GOOD_AFTER = '1 day'
/** Undo is there for a moment only. A day later nothing of what they threw away is left. */
export async function forgetThrownAway() {
  const old = await db()
    .select({ id: cards.id })
    .from(cards)
    .where(
      and(
        eq(cards.stands, 'gone'),
        sql`${cards.stoodAt} < now() - ${FOR_GOOD_AFTER}::interval`,
        sql`${EMPTY} is not true`,
      ),
    )
    .limit(MOST_OLD)
  for (const { id } of old)
    await itsTurn(id, async ({ of, write }) => {
      if ((await of(id)).stands === 'gone') await write(id, emptyCard() as unknown as Partial<Row>)
    })
}

/** They may still be picking another answer, or change a word. */
const RESTS_FOR_MS = 4_000
/** One of them at a time, and so often before it's left at that. */
const AT_IT_FOR_MS = 240_000,
  MOST_DRAFTS = 5
const waitsLong = (ms: number, since: typeof cards.changedAt | typeof cards.stoodAt) =>
  sql`${since} < now() - ${ms} * interval '1 millisecond'`
/** It lies there and shouldn't, or the other way round. */
const isDue = and(
  eq(cards.way, 'app'),
  eq(cards.does, 'Send'),
  sql`coalesce(${cards.draft} ->> 'none', '') <> 'true' and coalesce((${cards.draft} ->> 'tries')::int, 0) < ${MOST_TRIES} and coalesce((${cards.draft} ->> 'until')::timestamptz, now()) <= now()`,
  or(
    and(
      inArray(cards.stands, WAITS),
      waitsLong(RESTS_FOR_MS, cards.changedAt),
      waitsLong(RESTS_FOR_MS, cards.stoodAt),
      sql`${cards.draft} ->> 'of' is distinct from ${cards.print}`,
    ),
    and(eq(cards.stands, 'sent'), sql`${cards.draft} ? 'id'`),
    and(eq(cards.stands, 'gone'), waitsLong(UNDROP_WITHIN_MS, cards.stoodAt), sql`${cards.draft} ? 'id'`),
  ),
)
async function keepOne(id: string, ways: Ways) {
  const until = new Date(Date.now() + AT_IT_FOR_MS).toISOString()
  const [row] = await db()
    .update(cards)
    .set({
      draft: sql`coalesce(${cards.draft}, '{}'::jsonb) || jsonb_build_object('until', ${until}::text, 'tries', coalesce((${cards.draft} ->> 'tries')::int, 0) + 1)`,
    })
    .where(and(eq(cards.id, id), isDue))
    .returning()
  const way = row && ways[row.way]?.drafts
  if (!row || !way) return
  // Written down before one is put there. If this program stops right after, the next one knows that there may be one already.
  const begins = async () =>
    (
      await db()
        .update(cards)
        .set({ draft: { making: true, until, tries: row.draft?.tries ?? 1 } })
        .where(and(eq(cards.id, id), sql`${cards.draft} ->> 'until' = ${until}`))
        .returning({ id: cards.id })
    ).length > 0
  const now = await way.keep(leaving(row), WAITS.includes(row.stands), begins).catch(() => undefined)
  // Nobody knows what came of it. `tries` says how often it's tried, with a while between.
  // It took so long that another program is at it by now? Then only the one who knows what it's called there has something to say.
  if (now !== undefined)
    await itsTurn(id, async ({ of, write }) => {
      const current = await of(id)
      if (current.place.forgotten !== true && (current.draft?.until === until || now?.id))
        await write(id, { draft: now })
    })
}
/** The card is in front of them again. Perhaps they've sent it from that app's drafts meanwhile, and then nobody should ask them for a yes. Whoever takes the mark away does the looking, so it's done once. */
const isLookedFor = and(inArray(cards.stands, WAITS), sql`${cards.draft} ->> 'look' = 'true'`)
async function lookAgain(id: string, ways: Ways) {
  const [row] = await db()
    .update(cards)
    .set({ draft: sql`${cards.draft} - 'look'` })
    .where(and(eq(cards.id, id), isLookedFor))
    .returning()
  // It can't look? Then it's said at the yes, when it matters.
  const found = row && (await ways[row.way]?.drafts?.changed(leaving(row)).catch(() => undefined))
  if (!found) return
  const { draft, why } = found
  await itsTurn(id, async ({ of, write }) => {
    const now = await of(id)
    // They did something with it meanwhile. That counts more, and it's looked again at their yes.
    if (now.tries !== row.tries || !WAITS.includes(now.stands) || now.draft?.id !== row.draft?.id) return
    await write(id, why ? { stands: 'not-sent', why, draft } : { stands: 'sent', why: null, draft })
  })
}

/** Each by itself, beside everything else: an app that takes long holds nobody up. */
export async function keepDrafts(ways: Ways = WAYS_OUT) {
  const some = (which: typeof isDue) =>
    db().select({ id: cards.id }).from(cards).where(which).orderBy(cards.changedAt).limit(MOST_DRAFTS)
  const [due, soughtFor] = await Promise.all([some(isDue), some(isLookedFor)])
  if (isStopping) return
  const does = (work: typeof keepOne, all: typeof due) =>
    all.map(({ id }) => {
      const its = work(id, ways)
        .catch((error) => console.error('couldn’t keep a draft', error?.code))
        .finally(() => going.delete(its))
      going.add(its)
      return its
    })
  await Promise.all([...does(lookAgain, soughtFor), ...does(keepOne, due)])
}
