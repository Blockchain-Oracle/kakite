import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: { build: { externalizeDeps: false, outDir: 'out/lab', rollupOptions: { input: 'lab/index.ts' } } },
})
