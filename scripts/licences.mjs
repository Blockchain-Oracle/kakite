// Everybody's licence whose code or model goes out with Kakite, in one text file at /licences.txt. Nearly all of them ask for just that. Run before every start and every build. usage: node scripts/licences.mjs
import { execFileSync } from 'node:child_process'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const HOME = resolve(import.meta.dirname, '..'),
  TO = join(HOME, 'apps/web/public/licences.txt'),
  LINE = `\n${'-'.repeat(80)}\n`
/** They're not in any package, so their page is kept beside them. */
const MODELS = 'packages/core/voice-files/WHERE-FROM.md'

const all = Object.entries(
  JSON.parse(
    execFileSync('pnpm', ['licenses', 'list', '--prod', '--json'], {
      cwd: HOME,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }),
  ),
).flatMap(([licence, its]) => its.map((one) => ({ ...one, licence })))
const textOf = async (path) => {
  const file = (await readdir(path).catch(() => [])).find((one) => /^(licen[cs]e|copying)/i.test(one))
  return file ? (await readFile(join(path, file), 'utf8').catch(() => '')).trim() : ''
}
const parts = await Promise.all(
  all
    .toSorted((one, other) => one.name.localeCompare(other.name))
    .map(async ({ name, versions, paths, licence, author, homepage }) =>
      [
        `${name} ${versions.join(', ')}`,
        `${licence}${author ? `, ${author}` : ''}${homepage ? `, ${homepage}` : ''}`,
        await textOf(paths[0]),
      ]
        .filter(Boolean)
        .join('\n\n'),
    ),
)
await writeFile(
  TO,
  [
    `Kakite is made with the work of these people. Their licences, in full.`,
    (await readFile(join(HOME, MODELS), 'utf8')).trim(),
    ...parts,
  ].join(LINE),
)
