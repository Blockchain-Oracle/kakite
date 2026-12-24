// Next writes small scripts into each static page. A strict policy blocks them unless
// their fingerprints are listed, so this runs after the build and lists them page by page.
import { createHash } from 'node:crypto'
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PLACEHOLDER = "'sha256-INLINE'"
const HEADER = 'Content-Security-Policy'
const MAX_HEADER_BYTES = 4_096

const build = join(import.meta.dirname, '../.next')
const pages = join(build, 'server/app')

type Rule = { source: string; regex: string; headers: { key: string; value: string }[] }

const fingerprints = (file: string) =>
  [...readFileSync(file, 'utf8').matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    ([, code = '']) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
  )

const htmlFiles = globSync('**/*.html', { cwd: pages })
const isFallback = (file: string) => file.startsWith('_')

const list = (files: string[]) =>
  [...new Set(files.flatMap((file) => fingerprints(join(pages, file))))].join(' ')

const pathOf = (file: string) => `/${file.replace(/(^index)?\.html$/, '')}`

for (const manifest of [
  join(build, 'routes-manifest.json'),
  join(build, 'standalone/apps/web/.next/routes-manifest.json'),
]) {
  const routes = JSON.parse(readFileSync(manifest, 'utf8')) as { headers: Rule[] }
  const everywhere = routes.headers.find((rule) =>
    rule.headers.some(({ value }) => value.includes(PLACEHOLDER)),
  )
  const policy = everywhere?.headers.find(({ key }) => key === HEADER)
  if (!policy) throw new Error(`no ${PLACEHOLDER} in ${manifest}; run next build first`)

  const template = policy.value
  policy.value = template.replace(PLACEHOLDER, list(htmlFiles.filter(isFallback)))
  for (const file of htmlFiles.filter((name) => !isFallback(name))) {
    const value = template.replace(PLACEHOLDER, list([file]))
    if (value.length > MAX_HEADER_BYTES) throw new Error(`policy for ${file} is ${value.length} bytes`)
    const source = pathOf(file)
    routes.headers.push({ source, regex: `^${RegExp.escape(source)}(?:/)?$`, headers: [{ key: HEADER, value }] })
  }
  writeFileSync(manifest, JSON.stringify(routes))
}
console.log(`policy written for ${htmlFiles.length} pages`)
