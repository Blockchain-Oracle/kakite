// Puts the live line, and the program that changes the database, in one file each. The folders stay as they are here,
// because the second one finds its changes beside itself.
import { cp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'esbuild'

const REPO = join(import.meta.dirname, '../..'),
  OUT = join(import.meta.dirname, 'dist')
const CHANGES = 'packages/server/migrations'

await rm(OUT, { recursive: true, force: true })
await build({
  absWorkingDir: REPO,
  outbase: REPO,
  outdir: OUT,
  entryPoints: ['apps/live/src/main.ts', 'packages/server/src/db/migrate.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  legalComments: 'external',
  outExtension: { '.js': '.mjs' },
  // The Postgres library asks for its parts the old way, and tries this one only if it's there.
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  external: ['pg-native'],
})
await cp(join(REPO, CHANGES), join(OUT, CHANGES), { recursive: true })
