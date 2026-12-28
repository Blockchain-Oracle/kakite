// Puts the hand finder's files where the web app serves them itself, so nobody's browser asks Google for them.
// They go packed too: 9 MB on the way instead of 22. Run before every start and every build. usage: node scripts/hands.mjs
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants } from 'node:zlib'

const CORE = resolve(import.meta.dirname, '../packages/core')
const LIBRARY = join(CORE, 'node_modules/@mediapipe/tasks-vision')
const PUBLIC = resolve(import.meta.dirname, '../apps/web/public/hands')
const PACK = { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }

const { version } = JSON.parse(await readFile(join(LIBRARY, 'package.json'), 'utf8'))
const named = (await readFile(join(CORE, 'src/signing/hand-files.ts'), 'utf8')).match(/'\/hands\/([\d.]+)'/)?.[1]
if (named !== version) throw new Error(`hand-files.ts says ${named}, and the library here is ${version}`)

const to = join(PUBLIC, version)
const from = [
  ...['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm'].map((file) => [join(LIBRARY, 'wasm', file), file]),
  ...['gesture_recognizer.task', 'blaze_face_short_range.tflite', 'warm-up.webp'].map((file) => [join(CORE, 'hand-files', file), file]),
]
const isThere = (file) => stat(file).then(() => true, () => false)

if (!(await isThere(join(to, 'done')))) {
  await rm(PUBLIC, { recursive: true, force: true })
  await mkdir(to, { recursive: true })
  await Promise.all(from.map(([source, file]) => copyFile(source, join(to, file))))
  await Promise.all(['vision_wasm_module_internal.wasm', 'gesture_recognizer.task'].map(async (file) => writeFile(join(to, `${file}.br`), await promisify(brotliCompress)(await readFile(join(to, file)), PACK))))
  await writeFile(join(to, 'done'), '')
}
