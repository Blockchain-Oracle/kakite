// Puts the server in one file. The page itself, in public/, is served as it lies there.
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'esbuild'

const OUT = join(import.meta.dirname, 'dist')

await rm(OUT, { recursive: true, force: true })
await build({
  absWorkingDir: import.meta.dirname,
  outdir: OUT,
  entryPoints: ['src/main.ts', 'src/letter.tsx'],
  bundle: true,
  splitting: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  jsx: 'automatic',
  legalComments: 'external',
  outExtension: { '.js': '.mjs' },
  define: { 'process.env.NODE_ENV': '"production"' },
  // The Postgres library asks for its parts the old way, and tries this one only if it's there.
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  external: ['pg-native'],
})
