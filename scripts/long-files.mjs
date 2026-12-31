// No file is longer than 500 lines (Abu, 31 December 2026): nobody can keep more than that in their head, a person or an agent.
// The ones that were longer that day are in long-files.json. They may only get shorter, and each new low is the new limit.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const MOST = 500,
  LIST = new URL('long-files.json', import.meta.url),
  // The page of the version before, which some people still have a link to.
  NOT_OURS = /^apps\/web\/app\/old\/|^landing\/public\/|\.d\.ts$/
const before = JSON.parse(readFileSync(LIST, 'utf8')),
  files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    .split('\n')
    .filter((file) => /\.(tsx?|m?js|cjs|css|swift|c)$/.test(file) && !NOT_OURS.test(file) && existsSync(file))
const long = files
  .map((file) => [file, readFileSync(file, 'utf8').trimEnd().split('\n').length])
  .filter(([, lines]) => lines > MOST)
  .toSorted(([, a], [, b]) => b - a)

const grown = long.filter(([file, lines]) => lines > (before[file] ?? MOST))
if (grown.length && !process.argv.includes('--begin')) {
  console.error('Too long. Split it by what each part is for, before anything is added:\n')
  for (const [file, lines] of grown) console.error(`  ${lines} lines, ${before[file] ?? MOST} at most   ${file}`)
  process.exit(1)
}
const now = `${JSON.stringify(Object.fromEntries(long), null, 2)}\n`
if (now !== readFileSync(LIST, 'utf8')) writeFileSync(LIST, now)
