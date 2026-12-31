// The last step of `scripts/bring-back.sh`.
import { readFileSync } from 'node:fs'
import { LISTED, settleAfterCopy, type Gone } from './bring-back.ts'
import { closeDb } from './db/index.ts'
import { changeDatabase } from './db/migrate.ts'

const A_LINE = /^(\w+) ([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?::([a-zA-Z0-9_-]{43}))?$/
const gone: Gone = {},
  lines = readFileSync(process.argv[2]!, 'utf8').split('\n').filter(Boolean),
  last = lines.pop()
// A list that isn't whole would bring something back that somebody deleted.
if (last !== `all ${lines.length}`) throw new Error('That list isn’t whole')
for (const line of lines) {
  const [, name, id, mark] = A_LINE.exec(line) ?? []
  if (!id || Boolean(mark) !== (name === 'unlearned') || !LISTED.includes(name as keyof Gone))
    throw new Error('That list isn’t one of ours')
  ;(gone[name as keyof Gone] ??= []).push(mark ? `${id}:${mark}` : id)
}
// The copy can be from an older version.
await changeDatabase()
for (const [what, many] of Object.entries(await settleAfterCopy(gone))) console.log(`${what}: ${many}`)
await closeDb()
