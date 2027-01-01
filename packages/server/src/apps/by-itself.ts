// What happens to connected apps by itself. The live program looks: which ones broke, who never came back from an app's page, and which keys still have to be given back.
import { Fault } from '@kakite/core/faults'
import { and, eq, inArray, lt, lte, sql } from 'drizzle-orm'
import { itBroke } from '../broke.ts'
import { db } from '../db/index.ts'
import { connected, givenBack } from '../db/schema.ts'
import { inTurn } from '../kept/jobs.ts'
import { giveBackThere } from '../own-app.ts'
import { allBroken, giveBack } from './composio.ts'
import { DAY_MS, itIsBroken, keysOf, LINK_LASTS_MS, oneNow, put } from './row.ts'

/* ---------- what goes by itself. The live program looks ---------- */

const MOST_AT_ONCE = 20
/** Nobody should find out in the middle of asking for something. So it's looked, and then it's said on the page and beside the word "Apps". */
export async function lookForBroken() {
  const broken = await allBroken(),
    rows = broken.length
      ? await db()
          .select({ id: connected.id, account: connected.account })
          .from(connected)
          .where(and(eq(connected.stands, 'works'), inArray(connected.account, broken)))
      : []
  const over = await db()
    .select({ id: connected.id, account: connected.account })
    .from(connected)
    .where(and(eq(connected.stands, 'works'), lt(connected.endsAt, new Date())))
  for (const { id, account } of [...rows, ...over]) await itIsBroken(id, account)
}

/** They went to an app's page and never came back. A new one is gone, and one they had stays as it was. */
export async function forgetHalfway() {
  const old = await db()
    .select({ id: connected.id, owner: connected.owner })
    .from(connected)
    .where(
      and(
        eq(connected.gone, false),
        lt(connected.madeAt, new Date(Date.now() - LINK_LASTS_MS)),
        sql`(${connected.stands} = 'coming' or (${connected.link} ->> 'at')::bigint < ${Date.now() - LINK_LASTS_MS})`,
      ),
    )
    .limit(MOST_AT_ONCE * 10)
  for (const { id, owner } of old)
    await inTurn(owner, async (turn) => {
      const row = await oneNow(turn, id)
      if (row.stands === 'coming') {
        if (!row.link || Date.now() - row.link.at >= LINK_LASTS_MS)
          await put(turn, id, { gone: true, stands: 'off', link: null, keys: null, address: null, does: [] })
      } else await put(turn, id, { link: null })
    }).catch(() => {}) // Signed in meanwhile, or gone.
}

const TRY_AGAIN_MS = 60_000,
  LONGEST_WAIT_MS = DAY_MS,
  TELL_AFTER = 5,
  TRIES_AT_A_STRANGERS = 30
/** Gives keys back that nothing uses any more. It never gives up, because a key that's left behind still opens the door. */
export async function giveKeysBack() {
  const due = await db()
    .select()
    .from(givenBack)
    .where(lte(givenBack.nextAt, new Date()))
    .orderBy(givenBack.nextAt)
    .limit(MOST_AT_ONCE)
  await Promise.all(
    due.map(async ({ id, of, app, account, address, keys, tries }) => {
      try {
        if (account) await giveBack(app, account)
        // An app somebody added can be gone for good. After some weeks only ours is deleted.
        if (address && keys)
          await giveBackThere({ keys: keysOf({ keys, id: of }) }).catch((error) => {
            if (tries < TRIES_AT_A_STRANGERS) throw error
          })
        await db().delete(givenBack).where(eq(givenBack.id, id))
      } catch (error) {
        // Whoever runs Kakite stopped it. That's no failed try, and it goes as soon as it may.
        if (error instanceof Fault && error.code === 'stopped') return
        await db()
          .update(givenBack)
          .set({
            tries: tries + 1,
            nextAt: new Date(Date.now() + Math.min(TRY_AGAIN_MS * 2 ** tries, LONGEST_WAIT_MS)),
          })
          .where(eq(givenBack.id, id))
        if (account && tries + 1 === TELL_AFTER) await itBroke('composio', 'key not given back').catch(() => {})
        console.error('couldn’t give a key back', (error as { cause?: { code?: string } }).cause?.code)
      }
    }),
  )
}
