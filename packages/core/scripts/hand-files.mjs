// Puts the hand finder's files where an app can serve them itself, so nobody's browser asks Google for them.
// usage: node hand-files.mjs <public folder>
import { cpSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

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
