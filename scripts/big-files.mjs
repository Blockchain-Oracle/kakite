// Puts the big files where the web app serves them itself: what finds hands, what tells voices apart, and what draws a PDF. So nobody's browser asks somebody else for them.
// They go packed too, which is less than half on the way. Run before every start and every build. usage: node scripts/big-files.mjs
import { copyFile, cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants } from 'node:zlib'

const CORE = resolve(import.meta.dirname, '../packages/core'),
  PUBLIC = resolve(import.meta.dirname, '../apps/web/public'),
  LIBRARIES = join(CORE, 'node_modules')
const PACK = { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }
const isThere = (file) =>
  stat(file).then(
    () => true,
    () => false,
  )

/** `named`: the file that says at which address they are. Its version begins with the library's, so a new library never meets old files. */
async function put({ library, named, files, packed = [], folders = [] }) {
  const { version } = JSON.parse(await readFile(join(LIBRARIES, library, 'package.json'), 'utf8')),
    [, kind, says] = (await readFile(join(CORE, named), 'utf8')).match(/'\/(\w+)\/([\w.-]+)'/) ?? []
  if (says !== version && !says?.startsWith(`${version}-`))
    throw new Error(`${named} says ${says}, and the library here is ${version}`)
  const to = join(PUBLIC, kind, says)
  if (await isThere(join(to, 'done'))) return
  await rm(join(PUBLIC, kind), { recursive: true, force: true })
  await mkdir(to, { recursive: true })
  await Promise.all([
    ...files.map((file) => copyFile(join(CORE, file), join(to, basename(file)))),
    ...folders.map((folder) => cp(join(CORE, folder), join(to, basename(folder)), { recursive: true })),
  ])
  await Promise.all(
    packed.map(async (file) =>
      writeFile(join(to, `${file}.br`), await promisify(brotliCompress)(await readFile(join(to, file)), PACK)),
    ),
  )
  await writeFile(join(to, 'done'), '')
}

const HANDS = 'node_modules/@mediapipe/tasks-vision/wasm',
  VOICES = 'node_modules/onnxruntime-web/dist',
  PAPERS = 'node_modules/pdfjs-dist'
await put({
  library: '@mediapipe/tasks-vision',
  named: 'src/signing/hand-files.ts',
  packed: ['vision_wasm_module_internal.wasm', 'gesture_recognizer.task'],
  files: [
    `${HANDS}/vision_wasm_module_internal.js`,
    `${HANDS}/vision_wasm_module_internal.wasm`,
    ...['gesture_recognizer.task', 'blaze_face_short_range.tflite', 'warm-up.webp'].map((file) => `hand-files/${file}`),
  ],
})
await put({
  library: 'onnxruntime-web',
  named: 'src/hearing/voice-files.ts',
  packed: ['ort-wasm-simd-threaded.wasm', 'turns.onnx', 'prints.onnx', 'sounds.onnx'],
  files: [
    `${VOICES}/ort.wasm.bundle.min.mjs`,
    `${VOICES}/ort-wasm-simd-threaded.wasm`,
    ...['turns.onnx', 'prints.onnx', 'sounds.onnx', 'listener.js'].map((file) => `voice-files/${file}`),
  ],
})
await put({
  library: 'pdfjs-dist',
  named: 'src/kept/paper-files.ts',
  // The one for browsers of the last few years too, and not only the newest.
  files: ['pdf.min.mjs', 'pdf.worker.min.mjs'].map((file) => `${PAPERS}/legacy/build/${file}`),
  // Letters of other languages, letters a PDF only names, and the pictures browsers can't open.
  folders: ['cmaps', 'standard_fonts', 'wasm', 'iccs'].map((folder) => `${PAPERS}/${folder}`),
})
