import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { env } from '../env.ts'
import * as schema from './schema.ts'

const MOST_CONNECTIONS = 10

export type Db = NodePgDatabase<typeof schema>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/** Kept on globalThis, because Next loads this file again after every change while developing. */
const kept = globalThis as { kakiteDb?: Db & { $client: Pool } }

export function db() {
  kept.kakiteDb ??= drizzle(new Pool({ connectionString: env.database, max: MOST_CONNECTIONS }), { schema })
  return kept.kakiteDb
}

export async function closeDb() {
  await kept.kakiteDb?.$client.end()
  delete kept.kakiteDb
}
