// Everything that has to be right before a commit: lint, types, tests. Side by side, and only what's wrong is printed.
//   pnpm check              all of it
//   pnpm check core ui      only what belongs to these packages, for in between
//   pnpm lint | types | test   only one kind
//   pnpm check test people  one of the server's test files. With ×5 it runs five times at once, each with a database of its own: for what goes wrong only sometimes
//   pnpm check builds       the Mac's pages and the web, built as they go out. Not part of the rest: before a commit that touches them
// The server's tests empty their database, so each group of them has one of its own. Its name has to end in _test.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { availableParallelism } from 'node:os'
import { basename, join } from 'node:path'

const ROOT = join(import.meta.dirname, '..'),
  /** The computer stays usable while this runs. */
  AT_ONCE = Math.max(2, Math.ceil(availableParallelism() / 2)),
  /** Nothing of ours takes this long. What does, hangs. */
  TOO_LONG = 4 * 60_000,
  /** What takes longest in the server's tests, each in a group of its own. The rest is shared out between so many. */
  SLOW = ['brought-back', 'brought-back-late', 'outside', 'apps', 'cards', 'jobs', 'people'],
  RESTS = 4,
  KINDS = ['lint', 'types', 'test', 'builds'],
  /** What each server test file is called: "people". */
  SERVERS = readdirSync(join(ROOT, 'packages/server/test')).flatMap((file) =>
    file.endsWith('.test.ts') ? [basename(file, '.test.ts')] : [],
  )

const asked = process.argv.slice(2),
  kinds = KINDS.filter((kind) => asked.includes(kind)),
  one = asked.filter((word) => SERVERS.includes(word)),
  times = Number(asked.find((word) => word.startsWith('×'))?.slice(1) ?? 1),
  packages = asked.filter((word) => !KINDS.includes(word) && !one.includes(word) && !word.startsWith('×')),
  wants = (kind, name) =>
    !one.length &&
    (kinds.length ? kinds.includes(kind) : kind !== 'builds') &&
    (!packages.length || (name && packages.includes(name)))

const bin = (name) => join('node_modules/.bin', name),
  node = process.execPath,
  jobs = []
const add = (kind, name, cwd, command, env = {}) => jobs.push({ kind, name, cwd, command, env })

const hasLint = !one.length && (!kinds.length || kinds.includes('lint'))
for (const script of ['old-look', 'one-way-to-move', 'long-files', 'who-may-use-whom'])
  if (hasLint && existsSync(join(ROOT, `scripts/${script}.mjs`)))
    add('lint', script, '.', [node, `scripts/${script}.mjs`])
if (hasLint) {
  add('lint', 'format', '.', [bin('oxfmt'), '--check'])
  add('lint', 'oxlint', '.', [bin('oxlint'), '--deny-warnings'])
}

const PLACES = {
  core: 'packages/core',
  server: 'packages/server',
  ui: 'packages/ui',
  emails: 'packages/emails',
  live: 'apps/live',
  web: 'apps/web',
  desktop: 'apps/desktop',
}
for (const [name, cwd] of Object.entries(PLACES)) {
  if (!existsSync(join(ROOT, cwd, 'package.json'))) continue
  if (wants('types', name))
    add(
      'types',
      name,
      cwd,
      name === 'web'
        ? ['sh', '-c', `${bin('next')} typegen >/dev/null && ${bin('tsc')} --noEmit`]
        : [bin('tsc'), '--noEmit'],
    )
}
if (wants('test', 'core')) add('test', 'core', PLACES.core, [node, '--test', 'test/**/*.test.ts'])
if (wants('test', 'ui')) add('test', 'ui', PLACES.ui, [node, '--test', 'test/*.test.mjs'])
if (wants('test', 'server')) {
  const isSlow = (name) => SLOW.includes(name),
    rest = SERVERS.filter((name) => !isSlow(name)),
    // The longest begins first, so nothing waits for it at the end.
    groups = [
      ...SLOW.map((name) => [name]),
      ...Array.from({ length: RESTS }, (_, at) => rest.filter((_name, i) => i % RESTS === at)),
    ]
  for (const [at, group] of groups.entries())
    add(
      'test',
      `server ${group.length > 1 ? `${group[0]} and ${group.length - 1} more` : group[0]}`,
      PLACES.server,
      [node, '--test', '--test-concurrency=1', ...group.map((name) => `test/${name}.test.ts`)],
      { DATABASE: `kakite_${at}_test` },
    )
}
for (const name of one)
  for (let at = 0; at < times; at++)
    add(
      'test',
      `server ${name}${times > 1 ? ` ${at + 1}` : ''}`,
      PLACES.server,
      [node, '--test', `test/${name}.test.ts`],
      {
        DATABASE: `kakite_one_${at}_test`,
      },
    )
if (wants('builds', 'desktop')) add('builds', 'desktop', PLACES.desktop, [bin('electron-vite'), 'build'])
if (wants('builds', 'web')) add('builds', 'web', PLACES.web, ['pnpm', 'run', 'build'])
if (wants('test', 'live'))
  add('test', 'live', PLACES.live, [node, '--test', '--test-concurrency=1', 'test/*.test.ts'], {
    DATABASE: 'kakite_live_test',
  })

const databases = jobs.flatMap(({ env }) => (env.DATABASE ? [env.DATABASE] : []))
let server
if (databases.length) {
  if (!process.env.DATABASE_URL) execFileSync('scripts/db.sh', { cwd: ROOT, stdio: 'inherit' })
  server = new URL(
    process.env.DATABASE_URL ?? `postgres://kakite@127.0.0.1:${process.env.KAKITE_DB_PORT || 5477}/postgres`,
  )
  const { Client } = createRequire(join(ROOT, 'packages/server/package.json'))('pg'),
    client = new Client({ connectionString: String(server) })
  await client.connect()
  const { rows } = await client.query('select datname from pg_database')
  for (const name of databases)
    if (!rows.some(({ datname }) => datname === name)) await client.query(`create database ${name}`)
  await client.end()
}
/** Which keys the tests seal things with. They're nobody's. No test reaches OpenAI, and with this one none could, whatever key is on this computer. */
const KEYS = {
  AUTH_SECRET: 'only-for-the-checks-and-nowhere-else',
  LIVE_SECRET: 'only-for-the-checks',
  KEY_SECRET: 'only-for-the-checks-too',
  OPENAI_API_KEY: 'only-for-the-checks',
}

function run({ kind, name, cwd, command: [first, ...rest], env: { DATABASE, ...env } }) {
  const began = Date.now(),
    itsServer = DATABASE && Object.assign(new URL(server), { pathname: `/${DATABASE}` })
  return new Promise((done) => {
    let said = ''
    const child = spawn(first, rest, {
        cwd: join(ROOT, cwd),
        env: { ...process.env, ...KEYS, ...env, ...(itsServer ? { DATABASE_URL: String(itsServer) } : {}) },
      }),
      hangs = setTimeout(() => {
        said += `\nIt hung for ${TOO_LONG / 1000} seconds and was stopped.\n`
        child.kill('SIGKILL')
      }, TOO_LONG)
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (part) => (said += part))
    child.on('error', (why) => (said += why.message))
    child.on('close', (code) => {
      clearTimeout(hangs)
      done({ title: `${kind} ${name}`, isFine: code === 0, said, took: (Date.now() - began) / 1000 })
    })
  })
}
/** Of a test's words only what failed, or all of it when that can't be told. */
function whatFailed(said) {
  const at = said.indexOf('✖ failing tests:')
  return (at < 0 ? said : said.slice(at)).trim().split('\n').slice(0, 120).join('\n')
}

const began = Date.now(),
  waiting = jobs.toSorted((a, b) => Boolean(b.env.DATABASE) - Boolean(a.env.DATABASE)),
  results = []
await Promise.all(
  Array.from({ length: Math.min(AT_ONCE, jobs.length) }, async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const result = await run(next)
      results.push(result)
      if (!result.isFine) console.error(`\n✖ ${result.title}\n${whatFailed(result.said)}`)
    }
  }),
)
const wrong = results.filter(({ isFine }) => !isFine),
  slowest = results.toSorted((a, b) => b.took - a.took).slice(0, 4)
console.log(
  `\n${results.length - wrong.length} of ${results.length} fine in ${Math.round((Date.now() - began) / 1000)} s. Longest: ${slowest.map(({ title, took }) => `${title} ${took.toFixed(0)} s`).join(', ')}`,
)
if (wrong.length) {
  console.error(`Wrong: ${wrong.map(({ title }) => title).join(', ')}`)
  process.exit(1)
}
