import { join } from 'node:path'
import babel from '@rolldown/plugin-babel'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

const page = join(import.meta.dirname, 'src/page')
/** The live pages, only while building. The window opens them at kakite://app, so it has to be told where changes come from. */
const PAGES = Number(process.env.KAKITE_PAGES ?? 3402)
/** Where our server is. An app that's given to people names the real one when it's built. */
const SERVER = process.env.KAKITE_ADDRESS ?? 'http://localhost:3400',
  LIVE = process.env.LIVE_ADDRESS ?? 'ws://localhost:3401'
const define = {
  KAKITE_SERVER: JSON.stringify(SERVER),
  KAKITE_LIVE: JSON.stringify(LIVE),
  KAKITE_TRY: JSON.stringify(process.env.KAKITE_TRY ?? ''),
}

export default defineConfig({
  main: { define, build: { externalizeDeps: false } },
  // A page in its own closed room only takes an old kind of module here.
  preload: {
    build: { externalizeDeps: false, rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } } },
  },
  renderer: {
    root: page,
    server: { port: PAGES, strictPort: true, hmr: { protocol: 'ws', host: 'localhost', port: PAGES } },
    // What finds hands and tells voices apart, from the same folder as the web page's.
    publicDir: join(import.meta.dirname, '../web/public'),
    build: {
      rollupOptions: {
        input: { window: join(page, 'window.html'), over: join(page, 'over.html'), glass: join(page, 'glass.html') },
      },
    },
    plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  },
})
