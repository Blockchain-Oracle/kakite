// A pretend place for the copies of the database, and bringing one back from it.
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before } from 'node:test'
import { promisify } from 'node:util'
import { sql } from 'drizzle-orm'
import { db } from '../src/db/index.ts'

const has = (what: string) => {
  try {
    execFileSync(what, ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
export const skip = ['pg_dump', 'pg_restore', 'psql', 'age', 'age-keygen'].every(has)
  ? false
  : 'pg_dump or age isn’t on this computer'
const run = promisify(execFile)

/** R2, as far as Kakite uses it. */
export const files = new Map<string, Buffer>()
let isBroken = false
export const breaks = (is: boolean) => {
  isBroken = is
}
const box = createServer(async (asked, answer) => {
  const { pathname, searchParams } = new URL(asked.url!, 'http://box'),
    name = decodeURIComponent(pathname.slice('/box/'.length)),
    sent: Buffer[] = []
  for await (const some of asked) sent.push(some as Buffer)
  if (isBroken || !asked.headers.authorization) return answer.writeHead(403).end()
  if (searchParams.has('list-type'))
    return answer.end(
      [...files.keys()]
        .filter((key) => key.startsWith(searchParams.get('prefix')!))
        .toSorted()
        .map((key) => `<Contents><Key>${key}</Key></Contents>`)
        .join(''),
    )
  if (asked.method === 'PUT') {
    files.set(name, Buffer.concat(sent))
    return answer.end()
  }
  const file = files.get(name)
  if (!file) return answer.writeHead(404).end()
  answer.setHeader('content-length', file.length)
  answer.setHeader('etag', `"${createHash('md5').update(file).digest('hex')}"`)
  answer.end(asked.method === 'HEAD' ? undefined : file)
})
let key = ''
before(async () => {
  if (skip) return
  key = execFileSync('age-keygen', { stdio: ['ignore', 'pipe', 'ignore'] }).toString()
  await new Promise<void>((done) => {
    box.listen(0, '127.0.0.1', done)
  })
  Object.assign(process.env, {
    R2_ADDRESS: `http://127.0.0.1:${(box.address() as AddressInfo).port}`,
    R2_BOX: 'box',
    R2_ACCESS_KEY_ID: 'one',
    R2_SECRET_ACCESS_KEY: 'two',
    COPY_LOCK: key.match(/age1\w+/)![0],
  })
})
after(() => {
  box.close()
})

/** Each test file has a database of its own, and so what it brings back needs one of its own too. */
export const INTO = new URL(process.env.DATABASE_URL!).pathname.slice(1).replace(/_test$/, '_back_test')
const addressOf = (name: string) => String(Object.assign(new URL(process.env.DATABASE_URL!), { pathname: `/${name}` }))
export const asks = (address: string) => (what: string) =>
  execFileSync('psql', [address, '-Atc', what]).toString().trim()
/** The script that whoever runs Kakite would run. */
export const bringBack = (address: string) =>
  run(new URL('../../../scripts/bring-back.sh', import.meta.url).pathname, [address], {
    env: { ...process.env, KAKITE_COPY_KEY: key },
  })
export const freshInto = async () => {
  await db().execute(sql.raw(`drop database if exists ${INTO} with (force)`))
  await db().execute(sql.raw(`create database ${INTO}`))
  return addressOf(INTO)
}
export const dropInto = () => db().execute(sql.raw(`drop database if exists ${INTO} with (force)`))
/** Brings the newest copy back into a new database, and asks that one. */
export async function backInto(look: (ask: (what: string) => string, address: string) => Promise<void>) {
  const address = await freshInto()
  try {
    await bringBack(address)
    await look(asks(address), address)
  } finally {
    await dropInto()
  }
}
