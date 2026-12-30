// What goes away by itself. The live program runs this every hour.
import { and, eq, gt, lt, notInArray } from 'drizzle-orm'
import { GUEST_STAYS_DAYS } from '@kakite/core/limits'
import { db } from './db/index.ts'
import { forgetWhatStoodThere } from './cards.ts'
import { forgetWhatWasRead } from './doing.ts'
import { forgetFiles } from './files.ts'
import { forgetShared } from './shared.ts'
import { forgetTalkLinks } from './talk-link.ts'
import { asks, broke, codes, deleted, people, sessions, used } from './db/schema.ts'

const HOUR_MS = 3_600_000, DAY_MS = 24 * HOUR_MS
/** What was used, what broke, and who deleted everything. The page about people's data promises it. By then every sign-in has run out too. */
const COUNTS_STAY_DAYS = 90

/** Guests who never came back, and sign-ins and codes that ran out. */
export async function tidyUp(now = new Date()) {
  const lastSeen = new Date(now.getTime() - GUEST_STAYS_DAYS * DAY_MS)
  await db().delete(sessions).where(lt(sessions.expiresAt, now))
  await db().delete(codes).where(lt(codes.expiresAt, now))
  await db().delete(asks).where(lt(asks.lastRequest, now.getTime() - HOUR_MS))
  await forgetWhatWasRead()
  await forgetWhatStoodThere()
  await forgetFiles()
  await forgetShared(now)
  await forgetTalkLinks(now)
  const old = new Date(now.getTime() - COUNTS_STAY_DAYS * DAY_MS)
  await db().delete(used).where(lt(used.at, old))
  await db().delete(broke).where(lt(broke.last, old))
  await db().delete(deleted).where(lt(deleted.at, old))
  const seenLately = db().select({ id: sessions.userId }).from(sessions).where(gt(sessions.updatedAt, lastSeen))
  await db().delete(people).where(and(eq(people.isAnonymous, true), lt(people.createdAt, lastSeen), notInArray(people.id, seenLately)))
}
