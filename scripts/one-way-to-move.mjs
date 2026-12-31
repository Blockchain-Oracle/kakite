// Lightning CSS packs our styles, and drops a `translate`, `rotate` or `scale` that stands before a `transform` in the same rule. No warning, the thing just stands elsewhere.
// Found on 31 December 2026, when whoever signs in a talk stood half a width too far to the right. So a rule uses one of the two.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'packages', 'apps'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => file.endsWith('.css'))
const found = files.flatMap((file) => {
  let text
  try {
    text = readFileSync(file, 'utf8').replace(/\/\*[^]*?\*\//g, (note) => note.replace(/[^\n]/g, ''))
  } catch {
    return []
  }
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , inside]) => /(^|[;\s])(translate|rotate|scale):[^]*[;\s]transform:/.test(inside))
    .map((rule) => `${file}:${text.slice(0, rule.index + rule[1].length).split('\n').length}  ${rule[1].trim()}`)
})
if (found.length) {
  console.error(
    `These use translate, rotate or scale before transform, and lose it. Use only one of them.\n${found.join('\n')}`,
  )
  process.exit(1)
}
