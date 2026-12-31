// Nothing points backwards: core <- server, core <- ui <- the apps, and inside ui: look <- parts <- moments, stage <- places. The rules are in who-may-use-whom.json, and oxlint checks them.
// What pointed backwards on the day it began is in still-backwards.json. That list may only get shorter, and each new low is the new limit.
//   node scripts/who-may-use-whom.mjs            stops at a new one
//   node scripts/who-may-use-whom.mjs --begin    writes the list as it is now. After a move, because then the names are new
import { spawnSync } from 'node:child_process'
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs'

const RULES = new URL('who-may-use-whom.json', import.meta.url),
  LIST = new URL('still-backwards.json', import.meta.url),
  ROOT = new URL('..', import.meta.url)

/** A path that's written a little wrong finds nothing, and then everything looks fine. So each rule has to reach a file, or say that its folder isn't there yet. */
const { overrides } = JSON.parse(readFileSync(RULES, 'utf8'))
for (const files of overrides.flatMap((one) => one.files))
  if (!globSync(files.replace(/^\*\*\//, ''), { cwd: ROOT }).length)
    console.log(`No files yet for the rule about ${files}`)

const said = spawnSync(
  'node_modules/.bin/oxlint',
  ['-c', 'scripts/who-may-use-whom.json', '-f', 'json', 'packages', 'apps'],
  { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
)
if (!said.stdout.trim().startsWith('{')) throw new Error(`oxlint didn't answer: ${said.stdout}${said.stderr}`)
const found = JSON.parse(said.stdout).diagnostics.map(({ filename, message, help, labels }) => ({
  row: `${filename} uses ${message.match(/^'([^']+)'/)[1]}`,
  why: help,
  line: labels[0].span.line,
}))

const before = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : [],
  isBeginning = process.argv.includes('--begin'),
  fresh = found.filter(({ row }) => !before.includes(row))
if (fresh.length && !isBeginning) {
  console.error('This points backwards:\n')
  for (const { row, why, line } of fresh) console.error(`  ${row.replace(' uses', `:${line} uses`)}\n    ${why}`)
  process.exit(1)
}
const now = `${JSON.stringify([...new Set(found.map(({ row }) => row))].toSorted(), null, 2)}\n`
if (!existsSync(LIST) || now !== readFileSync(LIST, 'utf8')) writeFileSync(LIST, now)
if (isBeginning)
  console.log(`${JSON.parse(now).length} places still point backwards. They're in scripts/still-backwards.json.`)
