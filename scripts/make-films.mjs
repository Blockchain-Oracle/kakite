// Has the avatar sign what's agreed to before the camera or the sound goes on, and the short version of each page about us,
// once, into apps/web/public.
// Usage: node scripts/make-films.mjs http://localhost:3410   (our own server, with a key)
// Makes only the ones that are missing, so delete a film to have it made again.
// Read the new films back with both readers before they're used: an agreement has to say the right thing.
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { agreementFilms } from '../packages/core/src/constants/agreements.ts'
import { pageFilms } from '../packages/core/src/constants/signed-pages.ts'

const [base] = process.argv.slice(2)
if (!base) throw new Error('usage: node scripts/make-films.mjs http://localhost:3410')
const shelf = new URL('../apps/web/public/', import.meta.url)
for (const folder of ['agreements', 'pages']) await mkdir(new URL(`samples/${folder}/`, shelf), { recursive: true })

for (const { text, film } of [...agreementFilms, ...pageFilms]) {
  if (existsSync(new URL(film.slice(1), shelf))) continue
  const response = await fetch(new URL('/api/reading/films', base), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })
  if (!response.ok) throw new Error(`${text}: ${response.status} ${await response.text()}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  await writeFile(new URL(film.slice(1), shelf), bytes)
  console.log(`${film}  ${Math.round(bytes.length / 1000)} kB  ${text}`)
}
