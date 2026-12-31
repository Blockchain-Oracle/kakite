import { db } from '@kakite/server/db/index'
import { env } from '@kakite/server/env'
import { note, WATCH } from '@kakite/server/tell'
import { sql } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

/** What looks from outside says who it is. That it did is on the page for running it. */
const WATCHER = 'kakite-watch'

export async function GET(request: Request) {
  try {
    if (request.headers.get('user-agent') === WATCHER) await note(WATCH)
    else await db().execute(sql`select 1`)
    return Response.json({ well: true, version: env.release })
  } catch {
    return Response.json({ well: false, version: env.release }, { status: 503 })
  }
}
