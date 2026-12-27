import { join } from 'node:path'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

const pages = join(import.meta.dirname, 'src/renderer')

export default defineConfig({
  main: { build: { externalizeDeps: false } },
  // A sandboxed page only takes an old-style module here.
  preload: { build: { externalizeDeps: false, rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } } } },
  renderer: {
    // The same films, pictures and hand finder as the web page, from the same folder.
    publicDir: join(import.meta.dirname, '../web/public'),
    build: { minify: true, rollupOptions: { input: { index: join(pages, 'index.html'), panel: join(pages, 'panel.html') } } },
    plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
  },
})
