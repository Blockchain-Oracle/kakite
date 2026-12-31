// The look of 28 December is gone, and this keeps it gone: `pnpm check` stops at any of its colours or letters.
// The look that counts is in packages/ui/src/look/tokens.css, and why it is like that in context/design/app/how-it-looks.md.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const COLOURS =
  `14151a 5d6270 eeeff3 f5f6f9 e4e5ea 3b3e48 121213 1b1b1d 2a2a2d 202023 2f2f33 08090b 1b1e25 2a2d35 3a3e48
  22252d c4c7d1 a9adb9 e2ff55 f4f4f6 d6d6da a8a8af 8a8f9d d3d6df 46464c f3f4f7`.split(/\s+/)
const OLD = new RegExp(`#(${COLOURS.join('|')})\\b|google.sans`, 'i')
// The page of the version before, which some people still have a link to.
const NOT_OURS = /^apps\/web\/app\/old\//

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'packages', 'apps'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => /\.(css|tsx?|html|json)$/.test(file) && !NOT_OURS.test(file))
const found = files.flatMap((file) => {
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return []
  }
  return text
    .split('\n')
    .flatMap((line, at) => (OLD.test(line) ? [`${file}:${at + 1}  ${line.trim().slice(0, 90)}`] : []))
})
if (found.length) {
  console.error(
    `The old look is back in ${found.length} places. Use the names in look/tokens.css.\n${found.join('\n')}`,
  )
  process.exit(1)
}
