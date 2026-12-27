// Puts the hand finder's files where an app can serve them itself, so nobody's browser asks Google for them.
// usage: node hand-files.mjs <public folder> [--packed]
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const version = '0.10.35'
const library = dirname(createRequire(import.meta.url).resolve('@mediapipe/tasks-vision'))
const target = join(resolve(process.argv[2]), 'hands', version)

mkdirSync(target, { recursive: true })
for (const file of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
  cpSync(join(library, 'wasm', file), join(target, file))
}
for (const file of ['gesture_recognizer.task', 'blaze_face_short_range.tflite', 'warm-up.webp']) {
  cpSync(join(import.meta.dirname, '../hand-files', file), join(target, file))
}

// Over the internet the two big ones go packed: 9 MB instead of 20. See the rewrite in apps/web/next.config.ts.
if (process.argv.includes('--packed')) {
  for (const file of ['vision_wasm_module_internal.wasm', 'gesture_recognizer.task']) {
    const packed = join(target, `${file}.br`)
    if (existsSync(packed)) continue // Their address holds their version, so they never change.
    writeFileSync(packed, brotliCompressSync(readFileSync(join(target, file)), { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }))
  }
}
