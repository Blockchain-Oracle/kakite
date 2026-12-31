// The server of the workbench: the real pages of the Mac app, straight from the source, and the prototype beside them.
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const DESKTOP = resolve(import.meta.dirname, '../../apps/desktop')
export const BENCH = Number(process.env.KAKITE_BENCH ?? 3403)
const at = `http://127.0.0.1:${BENCH}`
const isUp = () =>
  fetch(`${at}/moments.html`).then(
    ({ ok }) => ok,
    () => false,
  )

/** Uses the one that's open already, so the second look is quick. */
export async function openBench() {
  if (await isUp()) return { at, close: async () => {} }
  const need = createRequire(join(DESKTOP, 'package.json')),
    { createServer } = await import(pathToFileURL(need.resolve('vite')).href)
  // The app's own way of building its pages, so there's no second one that could disagree.
  const { default: config } = await import(pathToFileURL(join(DESKTOP, 'electron.vite.config.ts')).href),
    { build: _, ...pages } = config.renderer
  const server = await createServer({
    ...pages,
    configFile: false,
    cacheDir: join(DESKTOP, 'node_modules/.vite-bench'),
    // Nothing here may ever reach our server.
    define: { KAKITE_SERVER: '"http://pretend.invalid"', KAKITE_LIVE: '"ws://pretend.invalid"', KAKITE_TRY: '""' },
    server: { host: '127.0.0.1', port: BENCH, strictPort: true, fs: { strict: false } },
    optimizeDeps: { entries: ['moments.html', 'moments/page.html', 'over.html', 'window.html'] },
    logLevel: 'error',
  })
  await server.listen()
  return { at, close: () => server.close() }
}
