// What's kept away from our server, at Cloudflare R2: a locked copy of the database every night, and the bare numbers of what was deleted since. Without those numbers there's no copy either, because it could never be brought back.
// The key that opens a copy isn't on the server. Bringing one back is `scripts/bring-back.sh`, by hand.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, openAsBlob } from 'node:fs'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AwsClient } from 'aws4fetch'
import { eq, sql } from 'drizzle-orm'
import { itBroke, writeDown } from './broke.ts'
import { db, type Tx } from './db/index.ts'
import { noted } from './db/schema.ts'
import { env } from './env.ts'
import { COPY, note, notedAs, TOO_OLD_MS } from './tell.ts'

const HOUR_MS = 3_600_000
/** A new one every night. When a night was missed, it's made as soon as that's noticed. */
const NIGHT_FROM_H = 1,
  NIGHT_TO_H = 4,
  OLD_AFTER_MS = 20 * HOUR_MS
const TAKES_WITHIN_MS = 1_800_000,
  PUTS_WITHIN_MS = 1_800_000
/** The cloud itself throws a copy away after this long, and the list below knows a day more. So every copy there is can be brought back. */
export const COPIES_STAY_DAYS = 14
const COPIES = 'copies/',
  GONE = 'gone/'

/** Its name is the time, so the newest one is the last in the list. */
const nameFor = (at: Date) => `${COPIES}${at.toISOString().replace(/[:.]/g, '-')}.age`

function storage() {
  const { outside } = env
  if (!outside) return
  const client = new AwsClient({
      accessKeyId: outside.id,
      secretAccessKey: outside.secret,
      service: 's3',
      region: 'auto',
      retries: 3,
    }),
    address = `${outside.address}/${outside.box}`
  return async (path: string, init: RequestInit & { within?: number } = {}) => {
    const { within = 30_000, ...rest } = init,
      answer = await client.fetch(`${address}/${path}`, { ...rest, signal: AbortSignal.timeout(within) })
    if (!answer.ok) {
      await answer.body?.cancel()
      throw Object.assign(new Error('the storage said no'), { code: `r2 ${answer.status}` })
    }
    return answer
  }
}

/** Runs one after the other, each into the next, and the last one into a file. It only worked when every one of them says so: a copy that broke off still makes a file that looks fine. */
function run(steps: { does: string; with: string[]; env?: Record<string, string> }[], into?: string) {
  const all = steps.map((step) =>
    spawn(step.does, step.with, {
      env: { ...process.env, ...step.env },
      stdio: ['pipe', 'pipe', 'ignore'],
      timeout: TAKES_WITHIN_MS,
    }),
  )
  all.forEach((one, i) => {
    const next = all[i + 1]
    if (next) {
      one.stdout.pipe(next.stdin)
      next.stdin.on('error', () => {})
    }
  })
  all[0]!.stdin.end()
  const last = all.at(-1)!.stdout,
    words: Buffer[] = [],
    file = into ? last.pipe(createWriteStream(into, { mode: 0o600 })) : undefined
  if (!into) last.on('data', (some: Buffer) => words.push(some))
  const ends = all.map(
    (one, i) =>
      new Promise<void>((done, wrong) => {
        one.on('error', () =>
          wrong(Object.assign(new Error('it isn’t here'), { code: `${steps[i]!.does} isn’t here` })),
        )
        one.on('close', (code) =>
          code === 0 ? done() : wrong(Object.assign(new Error('it broke off'), { code: `${steps[i]!.does} ${code}` })),
        )
      }),
  )
  const written =
    file &&
    new Promise<void>((done, wrong) => {
      file.on('close', () => done())
      file.on('error', wrong)
    })
  return Promise.all([...ends, written]).then(() => Buffer.concat(words).toString())
}

/** The address with its password never stands in a list of running programs. */
function wayIn(address: string) {
  const { hostname, port, username, password, pathname, searchParams } = new URL(address),
    tls = searchParams.get('sslmode')
  return {
    PGHOST: hostname.replace(/^\[|\]$/g, ''),
    PGPORT: port || '5432',
    PGUSER: decodeURIComponent(username),
    PGPASSWORD: decodeURIComponent(password),
    PGDATABASE: decodeURIComponent(pathname.slice(1)),
    ...(tls && { PGSSLMODE: tls }),
  }
}

const printOf = async (path: string) => {
  const print = createHash('md5')
  for await (const some of createReadStream(path)) print.update(some as Buffer)
  return print.digest('hex')
}
/** Makes one, reads all of it, locks it, puts it away, and looks if the very same thing lies there. */
export async function makeCopy(at = new Date()) {
  const put = storage(),
    lock = env.outside?.lock
  if (!put || !lock) return
  // First the list it needs when it's brought back, also when nothing is new in it: it has to be younger than the copy, and really there. If that can't be put there, this is no copy.
  await keepOutside({ always: true })
  const folder = await mkdtemp(join(tmpdir(), 'kakite-copy-')),
    plain = join(folder, 'plain'),
    locked = join(folder, 'locked')
  try {
    await run([
      {
        does: 'pg_dump',
        with: ['--format=custom', '--no-owner', '--no-privileges', `--file=${plain}`],
        env: wayIn(env.database),
      },
    ])
    const inside = (await run([{ does: 'pg_restore', with: ['--list', plain] }]))
      .split('\n')
      .filter((line) => line.includes(' TABLE DATA ')).length
    const {
      rows: [there],
    } = await db().execute<{ tables: number }>(
      sql`select count(*)::int as tables from pg_tables where schemaname not in ('pg_catalog', 'information_schema')`,
    )
    if (!there || inside < there.tables)
      throw Object.assign(new Error('something is missing in it'), { code: 'a copy without everything' })
    // The list of what's inside is at its front. Only reading all of it says if the rest is whole.
    await run([{ does: 'pg_restore', with: ['--file=/dev/null', plain] }])
    await run([{ does: 'age', with: ['--recipient', lock, plain] }], locked)
    await rm(plain)
    const { size } = await stat(locked),
      name = nameFor(at)
    await put(name, { method: 'PUT', body: await openAsBlob(locked), within: PUTS_WITHIN_MS })
    // What goes there in one piece gets its own print for a name.
    const lies = (await put(name, { method: 'HEAD' })).headers
    if (
      Number(lies.get('content-length')) !== size ||
      lies.get('etag')?.replace(/^W\/|"/g, '') !== (await printOf(locked))
    )
      throw Object.assign(new Error('it isn’t whole there'), { code: 'a copy that isn’t whole' })
    await note(COPY, { name, size, tables: inside })
    return { name, size, tables: inside }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

export async function copyAtNight(now = new Date()) {
  // On somebody's own computer there's nothing to lose.
  if (!env.outside) {
    if (env.address.startsWith('https:')) await itBroke('kakite', 'copy of the database: no room or no key for it')
    return
  }
  const last = await notedAs(COPY),
    old = last ? now.getTime() - last.at.getTime() : Infinity,
    hour = now.getUTCHours()
  if (old < OLD_AFTER_MS || (old < TOO_OLD_MS && !(hour >= NIGHT_FROM_H && hour < NIGHT_TO_H))) return
  // Also when the next one works: a night without one is trouble by itself.
  if (last && old >= TOO_OLD_MS) await itBroke('kakite', 'copy of the database: none for more than a day')
  try {
    await makeCopy(now)
  } catch (error) {
    await writeDown('kakite', `copy of the database: ${(error as { code?: string }).code ?? 'unknown'}`, error)
    throw error
  }
}

/* ---------- what's deleted ---------- */

/** `scripts/bring-back.sh` has filled this database, and hasn't taken out yet what was deleted since. Until it has, nobody comes in, and nothing is copied or listed from it. */
export const HALF_BACK = 'half back'
export async function isHalfBack() {
  const {
    rows: [now],
  } = await db().execute<{ isOurs: boolean }>(sql`select to_regclass('noted') is not null as "isOurs"`)
  return Boolean(now?.isOurs && (await db().select().from(noted).where(eq(noted.name, HALF_BACK))).length)
}
const DATABASE = 'database',
  LIST = 'list outside',
  LISTED_FOR_DAYS = COPIES_STAY_DAYS + 1
/** While a new version starts, two of these programs run for a moment, and a page may be at it too. One after the other, so an older list never takes the place of a newer one. */
const LISTS = 4_243
/** This database's own number. A copy has the same one, so it finds its own list, and a new empty database never writes over it. */
async function ownNumber(tx: Tx) {
  await tx
    .insert(noted)
    .values({ name: DATABASE, says: { id: crypto.randomUUID() } })
    .onConflictDoNothing()
  const [its] = await tx.select().from(noted).where(eq(noted.name, DATABASE))
  return String(its!.says.id)
}

/**
 * The numbers of what was deleted, thrown away or disconnected lately, outside within a minute, and at once when somebody deletes everything. So a copy that's brought back can't bring those back too.
 * How it stands now and not what happened: something that was put back isn't in it any more. The last line says how many there are, so half a list is seen for what it is.
 */
export async function keepOutside({ within = 30_000, always = false }: { within?: number; always?: boolean } = {}) {
  const put = storage()
  if (!put) return
  const lately = sql`now() - ${`${LISTED_FOR_DAYS} days`}::interval`
  await db().transaction(async (tx) => {
    // Whoever waits for this doesn't wait longer for their turn than for the cloud.
    await tx.execute(sql`select set_config('lock_timeout', ${String(within)}, true)`)
    await tx.execute(sql`select pg_advisory_xact_lock(${LISTS})`)
    if ((await tx.select().from(noted).where(eq(noted.name, HALF_BACK))).length)
      throw Object.assign(new Error('this database is only half back'), { code: 'only half back' })
    const { rows } = await tx.execute<{ line: string }>(sql`
      select 'people ' || person as line from deleted where at > ${lately}
      union all select 'unlearned ' || owner || ':' || mark from unlearned where at > ${lately}
      union all select 'things ' || id from things where gone and changed_at > ${lately}
      union all select 'cards ' || id from cards where stands = 'gone' and stood_at > ${lately}
      union all select 'jobs ' || id from jobs where gone and stood_at > ${lately}
      union all select 'files ' || id from files where gone and gone_at > ${lately}
      union all select 'shared ' || id from shared where gone_at > ${lately}
      union all select case when gone then 'forgotten ' else 'connected ' end || id from connected where (gone or stands = 'off') and stood_at > ${lately}
      union select what || ' ' || id from gone_since where at > ${lately}
      order by line`)
    const list = `${rows.map(({ line }) => `${line}\n`).join('')}all ${rows.length}\n`,
      print = createHash('sha256').update(list).digest('base64url'),
      [last] = await tx.select().from(noted).where(eq(noted.name, LIST))
    if (last?.says.print === print && !always) return
    await put(`${GONE}${await ownNumber(tx)}`, { method: 'PUT', body: list, within })
    await note(LIST, { print }, tx)
  })
}
/** The same, and whoever runs Kakite hears it when it doesn't work. It's tried again every minute. */
export const listOutside = async (within?: number) => {
  try {
    await keepOutside(within ? { within } : {})
  } catch (error) {
    await itBroke('kakite', `list of what’s deleted: ${(error as { code?: string }).code ?? 'unknown'}`)
  }
}
