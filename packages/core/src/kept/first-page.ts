// How the first page of a file looks, how many pages it has and what it says. Worked out on their own device: our server never draws what somebody else wrote.
import type * as Pdf from 'pdfjs-dist'
import { MOST_TO_WRITE } from '../asking/writing.ts'
import { isAnyPicture, typeOf } from './file.ts'
import { PAPER_FILES } from './paper-files.ts'

export type FirstPage = {
  /** As a JPEG. */ picture?: Blob
  pages?: number
  /** What's written in it, as far as anybody reads. A page that was photographed has no words. */ words?: string
}
/** So many points on its longer side: sharp where it stands biggest, in Library. */
const LONGEST = 1_400,
  CLEAR = 0.85,
  READS_PAGES = 12,
  /** One that's broken, or made to keep a computer busy, isn't drawn at all. */ WITHIN_MS = 20_000

let loads: Promise<typeof Pdf> | undefined
/** The library comes with the app, and only when the first PDF does. */
const library = () =>
  (loads ??= import(
    /* turbopackIgnore: true */ /* webpackIgnore: true */ /* @vite-ignore */ `${PAPER_FILES}/pdf.min.mjs`
  ).catch((error: unknown) => {
    loads = undefined
    throw error
  }) as Promise<typeof Pdf>)

function sheet(wide: number, high: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(wide))
  canvas.height = Math.max(1, Math.round(high))
  return canvas
}
const asPicture = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | undefined>((has) => {
    canvas.toBlob((blob) => has(blob ?? undefined), 'image/jpeg', CLEAR)
  })

async function wordsOf(paper: Pdf.PDFDocumentProxy) {
  let words = ''
  for (let n = 1; n <= Math.min(paper.numPages, READS_PAGES) && words.length < MOST_TO_WRITE; n++) {
    const { items } = await (await paper.getPage(n)).getTextContent()
    words += `${items.map((one) => ('str' in one ? one.str + (one.hasEOL ? '\n' : '') : '')).join('')}\n`
  }
  return words
    .replaceAll(/[^\S\n]+/g, ' ')
    .replaceAll(/\s*\n\s*/g, '\n')
    .trim()
    .slice(0, MOST_TO_WRITE)
}
async function ofPdf(bytes: ArrayBuffer): Promise<FirstPage> {
  const { getDocument, PDFWorker } = await library(),
    // One of its own for each, and gone with it. So nothing of one file is ever there when the next comes.
    port = new Worker(`${PAPER_FILES}/pdf.worker.min.mjs`, { type: 'module' }),
    worker = PDFWorker.create({ port }),
    opens = getDocument({
      data: new Uint8Array(bytes),
      worker,
      cMapUrl: `${PAPER_FILES}/cmaps/`,
      standardFontDataUrl: `${PAPER_FILES}/standard_fonts/`,
      wasmUrl: `${PAPER_FILES}/wasm/`,
      iccUrl: `${PAPER_FILES}/iccs/`,
    })
  let late: ReturnType<typeof setTimeout> | undefined
  const draws = async (): Promise<FirstPage> => {
    // Locked with a password it says so here, and nobody asks them for it.
    const paper = await opens.promise,
      first = await paper.getPage(1),
      { width, height } = first.getViewport({ scale: 1 }),
      viewport = first.getViewport({ scale: LONGEST / Math.max(width, height) }),
      canvas = sheet(viewport.width, viewport.height)
    await first.render({ canvas, viewport, background: '#fff' }).promise
    const [picture, words] = await Promise.all([asPicture(canvas), wordsOf(paper).catch(() => '')])
    return { pages: paper.numPages, ...(picture && { picture }), ...(words && { words }) }
  }
  try {
    return await Promise.race([
      draws(),
      new Promise<never>((_, fails) => {
        late = setTimeout(() => fails(new Error('it takes too long')), WITHIN_MS)
      }),
    ])
  } finally {
    clearTimeout(late)
    void opens.destroy().finally(() => {
      worker.destroy()
      port.terminate()
    })
  }
}
/** A photo, smaller, and the right way up. Not every browser can open every kind. */
async function ofPicture(bytes: ArrayBuffer, kind: string): Promise<FirstPage> {
  const its = await createImageBitmap(new Blob([bytes], { type: typeOf(kind) })),
    by = Math.min(1, LONGEST / Math.max(its.width, its.height)),
    canvas = sheet(its.width * by, its.height * by),
    on = canvas.getContext('2d')!
  // What you can see through is white, as on paper.
  on.fillStyle = '#fff'
  on.fillRect(0, 0, canvas.width, canvas.height)
  on.drawImage(its, 0, 0, canvas.width, canvas.height)
  its.close()
  const picture = await asPicture(canvas)
  return picture ? { picture } : {}
}
/** Nothing of it, when nobody can draw that kind here. */
export const firstPageOf = (bytes: ArrayBuffer, kind: string): Promise<FirstPage> =>
  (kind === 'pdf' ? ofPdf(bytes) : isAnyPicture(kind) ? ofPicture(bytes, kind) : Promise.resolve({})).catch(() => ({}))
