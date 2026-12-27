// Is every answer within the form's limit? node .github/submission/count.mjs
import { readFileSync } from 'node:fs'

const text = readFileSync(new URL('fields.md', import.meta.url), 'utf8')
for (const [, name, limit, answer] of text.matchAll(/^## (.+) \((\d+)\)\n\n([\s\S]*?)(?=\n## |$(?![\s\S]))/gm)) {
  const { length } = answer.trim()
  console.log(length <= Number(limit) ? 'ok  ' : 'LONG', `${length} of ${limit}`, name)
}
