// Writes down whose code runs in Kakite: a list for the credits page, and every licence in full for apps/web/public/licences.txt.
// Usage: node scripts/licences.mjs   (after adding, removing or updating a package)
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
/** What we chose ourselves. What those need in turn is in the full text. */
const CHOSEN = [
  ['web', ['next', 'react', 'react-dom', 'tailwindcss', 'openai']],
  ['core', ['zod', 'xstate', 'mediabunny', '@mediapipe/tasks-vision', 'minisearch']],
  ['ui', ['@xstate/react', 'lucide-react', 'client-zip', '@fontsource-variable/dm-sans']],
  ['desktop', ['electron', 'electron-updater', '@modelcontextprotocol/server']],
]
const folderOf = (place, name) => join(root, ['web', 'desktop'].includes(place) ? 'apps' : 'packages', place, 'node_modules', name)
const about = (folder) => JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
const textOf = (folder) => {
  const file = readdirSync(folder).find((name) => /^(licen[cs]e|copying)/i.test(name))
  return file && existsSync(join(folder, file)) ? readFileSync(join(folder, file), 'utf8').trim() : undefined
}

const chosen = CHOSEN.flatMap(([place, names]) =>
  names.map((name) => {
    const folder = folderOf(place, name)
    const { version, license, repository, homepage } = about(folder)
    const from = (typeof repository === 'string' ? repository : repository?.url) ?? homepage
    const link = `https://${from.replace(/^(git\+)?(https?|ssh|git):\/\/(git@)?/, '').replace(/^github:/, 'github.com/').replace(/^(?=[\w-]+\/[\w.-]+$)/, 'github.com/').replace(/\.git$/, '')}`
    return { name, version, licence: license, link, folder }
  }),
)

const used = Object.values(JSON.parse(execFileSync('pnpm', ['licenses', 'list', '--prod', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }))).flat()
const every = new Map([...used.flatMap(({ name, versions, license, paths }) => paths.map((folder, i) => [`${name} ${versions[i] ?? versions[0]}`, { licence: license, folder }])), ...chosen.map(({ name, version, licence, folder }) => [`${name} ${version}`, { licence, folder }])])
const parts = [...every].toSorted(([a], [b]) => a.localeCompare(b)).map(([name, { licence, folder }]) => `${name}\n${licence}\n\n${textOf(folder) ?? 'Its package has no licence file. The licence named above applies.'}`)
writeFileSync(join(root, 'apps/web/public/licences.txt'), `The code other people made that runs in Kakite, with every licence in full.\n\n${parts.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`)

/** Parts that didn't come as a package, with the notice their licence asks for. */
const pieces = [
  ['circle-flags 2.8.3 (the flags)', 'MIT', readFileSync(join(root, 'apps/web/public/flags/LICENSE'), 'utf8').trim()],
]
appendFileSync(join(root, 'apps/web/public/licences.txt'), pieces.map((piece) => `\n${'-'.repeat(72)}\n\n${piece[0]}\n${piece[1]}\n\n${piece[2]}\n`).join(''))

const lines = chosen.map(({ name, licence, link }) => `  { name: '${name}', licence: '${licence}', link: '${link}' },`)
writeFileSync(join(root, 'apps/web/site/pages/code-used.ts'), `// Written by scripts/licences.mjs. Don't change it by hand.\nexport const CODE_USED = [\n${lines.join('\n')}\n] as const\n`)
console.log(`${chosen.length} chosen, ${every.size} in all`)
