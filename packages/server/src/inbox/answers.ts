// "Dinner at mine? Can you come?" went to Sam two days ago. Has Sam answered? Looked for in that one conversation, only where it may always be read, and only while one of their devices is there. Any doubt, and nobody is asked whether they want to remind Sam.
import { cameOfIt, isStale, isToLookFor, type Waiting } from '@kakite/core/inbox/awaits'
import { GETS_MS } from '@kakite/core/inbox/who-waits'
import { looksEvery } from '@kakite/core/kept/lookout'
import { and, eq, inArray, lte, or, sql } from 'drizzle-orm'
import { connectedOf, type Connected } from '../apps/connected.ts'
import { lookInto } from '../apps/look-into.ts'
import { awaitsOf, withAwaits, type Row } from '../cards/row.ts'
import { itsTurn } from '../cards/turn.ts'
import { db } from '../db/index.ts'
import { cards } from '../db/schema.ts'
import { READERS } from './read.ts'
import { each } from './reader.ts'
import { whoAnswered } from './who-answered.ts'

const MOST_AT_ONCE = 500,
  /** An app that didn't answer. */ AGAIN_AFTER_MS = 30 * 60_000
type Looked = Map<string, number>
const LOOKED: Looked = new Map()

const wentAt = ({ stoodAt }: Row) => stoodAt.getTime()

/** `here`: everybody with a device that can hear of it. */
export async function lookForAnswers(here: Iterable<string>, { now = Date.now(), looked = LOOKED } = {}) {
  const owners = [...here]
  if (!owners.length) return
  const rows = await db()
    .select()
    .from(cards)
    .where(
      and(
        eq(cards.stands, 'sent'),
        inArray(cards.owner, owners),
        sql`${cards.place} ? 'awaits'`,
        or(lte(cards.stoodAt, new Date(now - GETS_MS)), sql`${cards.place} -> 'awaits' ? 'many'`),
      ),
    )
    .limit(MOST_AT_ONCE)
  await each([...Map.groupBy(rows, ({ owner }) => owner)], async ([owner, all]) => {
    const old = all.filter((row) => isStale(wentAt(row), now)),
      its = all.filter((row) => !old.includes(row) && !awaitsOf(row)?.over)
    await isOver(old)
    if (its.length) await lookFor(owner, its, now, looked)
  }).catch(() => {})
}

async function lookFor(owner: string, rows: Row[], now: number, looked: Looked) {
  const accounts = (await connectedOf(owner)).filter(
    ({ app, works, isOwn, may }) => READERS[app] && works && !isOwn && may.reads === 'always',
  )
  // Several were asked at once. Each of their answers counts as soon as it's there.
  const many = rows.filter((row) => awaitsOf(row)?.many && !awaitsOf(row)?.came),
    came: Row[] = []
  for (const account of accounts) {
    const its = many.filter(({ place }) => place.at === account.id),
      often = Math.min(...its.map((row) => looksEvery(wentAt(row), now)))
    if (!its.length || now - (looked.get(account.id) ?? 0) < often) continue
    looked.set(account.id, now)
    for (const one of await whoAnswered(owner, account, its).catch(() => [])) {
      came.push(one.row)
      await keep(one.row, { came: one.came })
    }
  }
  // Asked twice in the same conversation, it's one answer that's waited for.
  for (const its of Map.groupBy(
    rows.filter((row) => !came.includes(row) && isToLookFor(wentAt(row), awaitsOf(row) ?? {}, now)),
    ({ place }) => `${String(place.at)} ${String(place.thread)}`,
  ).values()) {
    const [newest, ...before] = its.toSorted((a, b) => wentAt(b) - wentAt(a)),
      account = accounts.find(({ id }) => id === newest!.place.at)
    if (!account || now - (looked.get(newest!.id) ?? 0) < AGAIN_AFTER_MS) continue
    looked.set(newest!.id, now)
    await isOver(before.filter((row) => !awaitsOf(row)?.many))
    const isOpen = await nobodyAnswered(owner, account, newest!).catch(() => undefined)
    if (isOpen === undefined || (!isOpen && awaitsOf(newest!)?.many)) continue
    looked.delete(newest!.id)
    await (isOpen ? keep(newest!, { late: new Date(now).toISOString() }) : isOver([newest!]))
  }
}

/** Throws when that app doesn't say. */
async function nobodyAnswered(owner: string, { id }: Connected, row: Row) {
  const { one, run, still } = await lookInto(owner, id, Object.keys(READERS)),
    reader = READERS[one.app]!,
    went = wentAt(row),
    { said } = await reader.whole(String(row.place.thread), run, one.as.who),
    address = row.to[0]?.address?.toLowerCase(),
    // They can have written about it in a new email, and only a person could tell.
    elsewhere =
      cameOfIt(said, went) === undefined && address
        ? (await reader.since([{ address }], went, run, one.as.who)).threads
        : []
  await still()
  return (
    cameOfIt(said, went) === undefined &&
    !elsewhere.some((thread) => thread.said.some(({ isMine, at }) => !isMine && Date.parse(at) > went))
  )
}

const isOver = async (rows: Row[]) => {
  for (const row of rows) await keep(row)
}
/** They can have taken care of it this very moment. Without `more` nobody waits for it from now on. */
const keep = (row: Row, more?: Waiting) =>
  itsTurn(row.id, async ({ of, write }) => {
    const now = await of(row.id),
      its = awaitsOf(now)
    if (now.stands === 'sent' && its) await write(row.id, { place: withAwaits(now.place, more && { ...its, ...more }) })
  })
