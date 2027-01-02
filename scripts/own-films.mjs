// The films of what Kakite says itself (packages/core/src/signing/own.ts). Each is made once, read back, and shipped with the app.
//   node scripts/own-films.mjs                                   which lines have none, and what making them costs
//   FILMS=1.50 READS=true node scripts/own-films.mjs two         makes what's missing for this signer, never over 1.50 dollars of Sign-Speak's credit. Only after a yes.
//   PRETEND=true node scripts/own-films.mjs two                  copies one old film under every name, to try the app. They're never committed: --clean takes them away again
// Reading back is signing time, so it's asked for by itself and counts as a test, under the same cap as every other one. It stops when that's used up.
// A film that lost or turned round something isn't used, and isn't made again: .data/signer/own-refused.json says what was read. Take a line out of there to try it once more.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { factsChanged, turnedAround } from '../packages/core/src/signing/same-words.ts'
import { MAC_SAYS, nameOfFilm, OWN_FILMS, ownParts, SHAPE_SAYS } from '../packages/core/src/signing/own.ts'
import { secondsFor } from '../packages/core/src/signing/to-sign.ts'

const DOLLARS_A_SECOND = 0.4 / 60,
  WHO = ['one', 'two', 'three']
const root = join(import.meta.dirname, '..'),
  folder = join(root, 'apps/web/public', OWN_FILMS),
  list = join(folder, 'films.json')
const films = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : {},
  write = () => writeFileSync(list, `${JSON.stringify(films, null, 1)}\n`)
const [who = 'two'] = process.argv.slice(2).filter((one) => WHO.includes(one)),
  parts = ownParts()
const REFUSED = join(root, '.data/signer/own-refused.json'),
  refused = existsSync(REFUSED) ? JSON.parse(readFileSync(REFUSED, 'utf8')) : {}
mkdirSync(folder, { recursive: true })

// What nobody says any more goes.
const wanted = new Set(parts.flatMap(({ signs }) => WHO.map((one) => nameOfFilm(signs, one))))
for (const [name, { pretend }] of Object.entries(films))
  if (!wanted.has(name) || (pretend && process.argv.includes('--clean'))) {
    delete films[name]
    rmSync(join(folder, `${name}.mp4`), { force: true })
  }
write()
// The Mac's lines stand in its code. Here it's seen when one was changed, or a new one needs something from them. Good news is written and gone, and nobody signs a ⌘.
const NO_NEED = new Set(['Good.', 'Copied.', 'In the bin.', 'It’s in your Pictures.'])
const mac = globSync('apps/desktop/src/page/over/*.ts', { cwd: root })
  .map((file) => readFileSync(join(root, file), 'utf8'))
  .join('\n')
for (const says of MAC_SAYS) if (!mac.includes(`'${says}'`)) console.log(`The Mac doesn’t say this any more: ${says}`)
for (const [, says] of mac.matchAll(/\bline\('([^']+)'(?=[^\n]*stays: 'long')/g))
  if (!MAC_SAYS.includes(says) && !NO_NEED.has(says))
    console.log(`The Mac says this too, and it isn’t in own.ts: ${says}`)
const shape = globSync('packages/ui/src/**/*.tsx', { cwd: root })
  .map((file) => readFileSync(join(root, file), 'utf8'))
  .join('\n')
/** Inside <Own>, as the one sentence of a line, or with a name of its own. */
const said = [
  ...[
    ...shape.matchAll(/<OwnSays words=\{([A-Z_]+)\}/g),
    ...shape.matchAll(/<Line says=\{[\w.]+ \? [A-Z_]+ : ([A-Z_]+)\}/g),
  ]
    .flatMap(([, name]) => [...shape.matchAll(new RegExp(`\\b${name} = ('[^']+')`, 'g'))])
    .map(([, its]) => ['', its.slice(1, -1)]),
  ...shape.matchAll(/<Own>([^<{]+)<\/Own>|<Line\b(?:(?!\bsays=)[^>])*\bsays=(?:"([^"]+)"|\{\w+ \?\? '([^']+)'\})/g),
].map(([, own, line, otherwise]) => own ?? line ?? otherwise)
for (const says of SHAPE_SAYS) if (!said.includes(says)) console.log(`The shape doesn’t say this any more: ${says}`)
for (const says of new Set(said))
  if (!SHAPE_SAYS.includes(says) && !MAC_SAYS.includes(says) && !NO_NEED.has(says))
    console.log(`The shape says this too, and it isn’t in own.ts: ${says}`)
const missing = parts.filter(({ signs }) => !films[nameOfFilm(signs, who)] && !refused[nameOfFilm(signs, who)]),
  seconds = secondsFor(missing)
console.log(
  `${parts.length} sentences. For “${who}” ${missing.length} have no film: about ${Math.round(seconds)} seconds of signing, ${(seconds * DOLLARS_A_SECOND).toFixed(2)} dollars.`,
)

if (process.env.PRETEND === 'true') {
  for (const { signs, says } of missing) {
    const name = nameOfFilm(signs, who)
    copyFileSync(join(root, '.data/signer/kept/three-a.mp4'), join(folder, `${name}.mp4`))
    films[name] = { says, seconds: 3, pretend: true }
  }
  write()
  console.log('Pretend films are in. node scripts/own-films.mjs --clean takes them away.')
} else if (process.env.FILMS) {
  const most = Number(process.env.FILMS)
  if (!(most > 0)) throw new Error('FILMS is the most it may cost, in dollars')
  const { madeSmall } = await import('../packages/server/src/signed.ts'),
    { deleteFilm, giveFilm, howIsReading, readFilm, signFilm } = await import('../packages/server/src/sign-speak.ts')
  const { take } = await import('../packages/server/src/limits.ts'),
    { db } = await import('../packages/server/src/db/index.ts'),
    tester =
      process.env.READS === 'true'
        ? (await db().execute(`select id from people where email like 'try-%@kakite.test' limit 1`)).rows[0]?.id
        : undefined
  /** What Sign-Speak reads in its own film. It's laid on a grey wall first, because a cut-out has none. */
  const readBack = async (film, longest) => {
    const [from, to] = ['mov', 'mp4'].map((kind) => join(tmpdir(), `own-${randomUUID()}.${kind}`))
    try {
      writeFileSync(from, film)
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-i',
        from,
        '-filter_complex',
        'color=c=0xb9c0c8:s=640x640:r=30[wall];[0:v]scale=-2:600[who];[wall][who]overlay=(W-w)/2:H-h:shortest=1',
        '-an',
        '-pix_fmt',
        'yuv420p',
        to,
      ])
      await take({ id: tester, guest: false, test: true }, 'signing', longest)
      const file = await giveFilm(new Blob([readFileSync(to)]), 'video/mp4', longest, async () => {})
      try {
        const id = await readFilm({ key: randomUUID(), file, careful: true })
        for (let i = 0; i < 60; i += 1) {
          const it = await howIsReading(id)
          if (it.now !== 'reading') return it.words ?? ''
          await new Promise((go) => {
            setTimeout(go, 1_000)
          })
        }
        return ''
      } finally {
        void deleteFilm(file)
      }
    } finally {
      for (const one of [from, to]) rmSync(one, { force: true })
    }
  }
  let spent = 0
  for (const part of missing) {
    if (spent + secondsFor([part]) * DOLLARS_A_SECOND > most) {
      console.log(`Stopped before ${most} dollars.`)
      break
    }
    const { signs, says } = part,
      name = nameOfFilm(signs, who),
      made = await signFilm(signs, who, 60_000)
    spent += made.seconds * DOLLARS_A_SECOND
    const read = process.env.READS === 'true' ? await readBack(made.film, made.seconds + 1) : undefined
    const lost =
      read === undefined
        ? []
        : [
            ...factsChanged(says, read).lost,
            ...factsChanged(says, read).added,
            ...(turnedAround(says, read) ? ['turned round'] : []),
          ]
    console.log(
      `${lost.length ? 'LOOK ' : 'ok   '} ${says}${read === undefined ? '' : `  →  ${read}`}${lost.length ? `  (${lost.join(', ')}, so it isn’t used)` : ''}`,
    )
    if (lost.length) {
      refused[name] = { says, read }
      writeFileSync(REFUSED, `${JSON.stringify(refused, null, 1)}\n`)
      continue
    }
    writeFileSync(join(folder, `${name}.mp4`), await madeSmall(made.film))
    films[name] = { says, seconds: made.seconds, ...(read !== undefined && { read }) }
    write()
  }
  console.log(`${spent.toFixed(2)} dollars of credit used.`)
}
