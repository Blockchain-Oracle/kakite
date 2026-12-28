import { db } from '@kakite/server/db/index'
import { env } from '@kakite/server/env'
import { sql } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await db().execute(sql`select 1`)
    return Response.json({ well: true, version: env.release })
  } catch {
    return Response.json({ well: false, version: env.release }, { status: 503 })
  }
}
