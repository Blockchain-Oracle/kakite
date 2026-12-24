import { connection } from 'next/server'
import { checkDatabase } from '@/server/db'

const NO_STORE = { 'cache-control': 'no-store' }

export async function GET() {
  await connection()
  try {
    const { since } = checkDatabase()
    return Response.json({ ok: true, version: process.env.APP_COMMIT ?? 'local', database: { since } }, { headers: NO_STORE })
  } catch (error) {
    console.error('health: database check failed', error)
    return Response.json({ ok: false, reason: 'database' }, { status: 503, headers: NO_STORE })
  }
}
