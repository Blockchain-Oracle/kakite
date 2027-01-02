// What's attached to something in one of their apps, taken out: a paper from an email, a photo from a chat. It's a file of theirs from then on, for a day, or for as long as they want it.
// The service that carries the apps gives an address for it that only works for a moment. So it's fetched at once, and the brain only ever gets our own id for it.
import { A_KIND, fileNameOf, isPicture, MOST_FILES_AT_ONCE, typeOf, type MadeFile } from '@kakite/core/kept/file'
import { newFile, type ToKeep } from './files.ts'
import { looksOf } from './making.ts'
import { FOR_FILES, publicFetch } from './public-fetch.ts'

const COMES_WITHIN_MS = 30_000
/** What comes out of an app stays here so long, unless they keep it. */
export const HERE_FOR_MS = 86_400_000
/** Of one answer, all together. */
const ALL_WITHIN_MS = 60_000,
  ALL_BYTES = 40_000_000
/** What the first bytes of a file say about it. Apps often only say "some file". */
const BEGINS: [string, string][] = [
  ['%PDF-', 'pdf'],
  ['\u0089PNG', 'png'],
  ['\u00ff\u00d8\u00ff', 'jpg'],
  ['GIF8', 'gif'],
  ['PK\u0003\u0004', 'zip'],
]
const OFFICE = 'application/vnd.openxmlformats-officedocument.'
const KIND_OF: Record<string, string> = {
  'text/plain': 'txt',
  'text/csv': 'csv',
  'text/calendar': 'ics',
  'text/html': 'html',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
  'image/heic': 'heic',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'application/json': 'json',
  [`${OFFICE}wordprocessingml.document`]: 'docx',
  [`${OFFICE}spreadsheetml.sheet`]: 'xlsx',
  [`${OFFICE}presentationml.presentation`]: 'pptx',
}

type Lies = { s3url: string; name?: unknown; mimetype?: unknown }
const isFile = (value: object): value is Lies =>
  typeof (value as Lies).s3url === 'string' && /^(?:https:|data:)/.test((value as Lies).s3url)

/** Without its `bytes`, what its name and the app say has to be enough. */
export function named(
  { name, mimetype }: Pick<Lies, 'name' | 'mimetype'>,
  bytes?: Buffer,
): { name: string; kind: string } {
  const whole = typeof name === 'string' ? name.trim() : '',
    [, bare = whole, end = ''] = /^(.*)\.([^.]+)$/s.exec(whole) ?? [],
    its = end.toLowerCase()
  if (bare && A_KIND.test(its)) return { name: bare, kind: its }
  const starts = bytes?.subarray(0, 8).toString('latin1') ?? '',
    begins = BEGINS.find(([one]) => starts.startsWith(one))?.[1],
    told = KIND_OF[String(mimetype).split(';')[0]!]
  // A letter from Word is a zip from inside, and only the app can say which one it is.
  return { name: whole || 'File', kind: (begins === 'zip' ? told : begins) ?? told ?? begins ?? 'bin' }
}

/** An app they added themselves gives the file along, and the others say where it lies. */
async function bytesAt(place: string, all: AbortSignal) {
  if (place.startsWith('data:')) return Buffer.from(place.slice(place.indexOf(',') + 1), 'base64')
  const got = await publicFetch(
    place,
    { signal: AbortSignal.any([AbortSignal.timeout(COMES_WITHIN_MS), all]) },
    { line: FOR_FILES },
  )
  if (!got.ok) {
    await got.body?.cancel()
    throw new Error(String(got.status))
  }
  return Buffer.from(await got.arrayBuffer())
}

/** `data`, with our own id in the place of every file in it. What doesn't come, or doesn't fit, says so there. */
export async function takeOut(
  data: unknown,
  {
    job,
    step,
    asked,
    app,
    room,
  }: { job: string; step: string; asked: string; app: string; room: () => Promise<number> },
): Promise<{ data: unknown; kept: ToKeep[] }> {
  const kept: ToKeep[] = [],
    until = new Date(Date.now() + HERE_FOR_MS),
    enough = AbortSignal.timeout(ALL_WITHIN_MS)
  let left: number | undefined,
    many = 0,
    got = 0
  const one = async (its: Lies): Promise<unknown> => {
    if (many >= MOST_FILES_AT_ONCE)
      return { name: its.name, not_here: `Only ${MOST_FILES_AT_ONCE} at once. Ask for it by itself.` }
    if (got >= ALL_BYTES) return { name: its.name, not_here: 'That was a lot at once. Ask for this one by itself.' }
    many += 1
    try {
      const bytes = await bytesAt(its.s3url, enough),
        { name, kind } = named(its, bytes),
        id = newFile()
      got += bytes.length
      left ??= await room()
      if (!bytes.length || bytes.length > left)
        return {
          name: its.name,
          not_here: bytes.length
            ? 'They have no room for it any more. They can delete files in Library.'
            : 'It was empty.',
        }
      left -= bytes.length
      kept.push({
        id,
        name,
        kind,
        whole: bytes,
        asked,
        job,
        step,
        open: [],
        outOf: app,
        until,
        ...(isPicture(kind) && looksOf(bytes)),
      })
      return { file: id, name: fileNameOf({ name, kind }), size: bytes.length }
    } catch {
      return { name: its.name, not_here: 'It didn’t come, or it’s too big to bring here. They can open it there.' }
    }
  }
  const go = async (value: unknown): Promise<unknown> => {
    if (typeof value !== 'object' || value === null) return value
    if (isFile(value)) return one(value)
    if (Array.isArray(value)) {
      const all = []
      for (const its of value) all.push(await go(its))
      return all
    }
    const all: [string, unknown][] = []
    for (const [name, its] of Object.entries(value)) all.push([name, await go(its)])
    return Object.fromEntries(all)
  }
  return { data: await go(data), kept }
}

/* ---------- reading one ---------- */

/** OpenAI reads these as they are. From its own page about files, 29 December 2026. */
const AS_A_FILE = ['pdf', 'doc', 'docx', 'rtf', 'odt', 'ppt', 'pptx', 'xls', 'xlsx'],
  AS_A_PICTURE = ['png', 'jpg', 'jpeg', 'webp', 'gif']
const MOST_READ_BYTES = 15_000_000,
  MOST_LETTERS = 40_000,
  FEW_PAGES = 10
/** Anything else that's made of words. There's no list of those. */
const wordsIn = (bytes: Buffer) => {
  try {
    const words = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return words.includes('\0') ? undefined : words
  } catch {
    return undefined
  }
}
/** What the brain gets to see of a file. Nothing at all when nobody here can read that kind. */
export function toRead(
  { name, kind }: Pick<MadeFile, 'name' | 'kind'>,
  bytes: Buffer,
): Record<string, unknown> | undefined {
  if (bytes.length > MOST_READ_BYTES) return undefined
  const lies = `data:${typeOf(kind)};base64,${bytes.toString('base64')}`
  if (AS_A_PICTURE.includes(kind)) return { type: 'input_image', image_url: lies, detail: 'high' }
  // Of a long one it sees the pages small. Its words come whole either way.
  if (AS_A_FILE.includes(kind))
    return {
      type: 'input_file',
      filename: fileNameOf({ name, kind }),
      file_data: lies,
      ...(kind === 'pdf' && {
        detail: (bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0) > FEW_PAGES ? 'low' : 'high',
      }),
    }
  const words = wordsIn(bytes)
  return words === undefined
    ? undefined
    : {
        type: 'input_text',
        text:
          words.length > MOST_LETTERS
            ? `${words.slice(0, MOST_LETTERS)}… (${words.length - MOST_LETTERS} more letters)`
            : words,
      }
}
