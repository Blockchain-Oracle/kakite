// What goes away by itself. The live program runs this every hour.
import { and, eq, gt, isNull, lt, ne, notInArray, or } from 'drizzle-orm'
import { GUEST_STAYS_DAYS } from '@kakite/core/limits'
import { db } from './db/index.ts'
import { forgetThrownAway, forgetWhatStoodThere } from './cards/waiting.ts'
import { forgetWhatWasRead } from './agent/clean-up.ts'
import { forgetFiles } from './files.ts'
import { dropUnkept } from './kept/changing-a-job.ts'
import { forgetShared } from './shared.ts'
import { forgetTalkLinks } from './talk-link.ts'
import { asks, broke, codes, deleted, goneSince, joined, limits, people, sessions, used } from './db/schema.ts'
import { COPIES_STAY_DAYS } from './outside.ts'

const HOUR_MS = 3_600_000,
  DAY_MS = 24 * HOUR_MS
/** What was used, what broke, and who deleted everything. The page about people's data promises it. By then every sign-in has run out too. */
const COUNTS_STAY_DAYS = 90

/** Guests who never came back, and sign-ins and codes that ran out. */
export async function tidyUp(now = new Date()) {
  const lastSeen = new Date(now.getTime() - GUEST_STAYS_DAYS * DAY_MS)
  await db().delete(sessions).where(lt(sessions.expiresAt, now))
  await db().delete(codes).where(lt(codes.expiresAt, now))
  await db()
    .delete(asks)
    .where(lt(asks.lastRequest, now.getTime() - HOUR_MS))
  await dropUnkept()
  await forgetWhatWasRead()
  await forgetWhatStoodThere()
  await forgetThrownAway()
  await forgetFiles()
  await forgetShared(now)
  await forgetTalkLinks(now)
  const old = new Date(now.getTime() - COUNTS_STAY_DAYS * DAY_MS)
  // What thinking cost since money was put in stays until more is: what's left there is counted from it.
  const [put] = await db().select({ at: limits.changedAt }).from(limits).where(eq(limits.name, 'openai-put-in'))
  await db()
    .delete(used)
    .where(and(lt(used.at, old), put && or(ne(used.service, 'openai'), lt(used.at, put.at))))
  // By now no copy of the database knows the guest they were.
  await db()
    .delete(joined)
    .where(and(isNull(joined.email), lt(joined.at, new Date(now.getTime() - (COPIES_STAY_DAYS + 1) * DAY_MS))))
  await db()
    .delete(goneSince)
    .where(lt(goneSince.at, new Date(now.getTime() - (COPIES_STAY_DAYS + 1) * DAY_MS)))
  await db().delete(broke).where(lt(broke.last, old))
  await db().delete(deleted).where(lt(deleted.at, old))
  const seenLately = db().select({ id: sessions.userId }).from(sessions).where(gt(sessions.updatedAt, lastSeen))
  await db()
    .delete(people)
    .where(and(eq(people.isAnonymous, true), lt(people.createdAt, lastSeen), notInArray(people.id, seenLately)))
}
