// The files Kakite made for somebody, in the hands of this Mac: opened in the app they always use, printed, and given to other apps.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { promisify } from 'node:util'
import type { InHand } from '@kakite/core/device'
import { A_KIND, canPrint, fileNameOf, runsWhenOpened } from '@kakite/core/files'
import { app, nativeImage, shell, ShareMenu } from 'electron'
import { keep, kept } from './kept.ts'
import { printThis } from './mac.ts'
import { kakiteWindow } from './window.ts'

/** So many are remembered. An older one is simply saved again. */
const MOST_REMEMBERED = 200
/** Of files with one name in one folder. */
const MOST_ALIKE = 500

/** Beside the ones that are there already, never over them. */
async function saveIn(folder: string, { name, kind, bytes }: InHand): Promise<string> {
  await mkdir(folder, { recursive: true })
  const whole = fileNameOf({ name, kind }), bare = whole.slice(0, -kind.length - 1)
  for (let i = 1; i <= MOST_ALIKE; i++) {
    const path = join(folder, i === 1 ? whole : `${bare} ${i}.${kind}`)
    try { await writeFile(path, Buffer.from(bytes), { flag: 'wx' }); return path } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error }
  }
  throw new Error('no room for that name')
}
/** Where everything they get lands. When they've told the Mac that Kakite may not go there, it has a folder of its own. */
const saveForThem = (file: InHand) => saveIn(app.getPath('downloads'), file).catch(() => saveIn(join(app.getPath('home'), 'Kakite'), file))
/** Only to hand it on, so it keeps its plain name however often. What's in one never changes. The Mac clears this place by itself. */
async function saveForNow(file: InHand): Promise<string> {
  const folder = join(app.getPath('temp'), 'Kakite', file.id), path = join(folder, fileNameOf(file))
  await mkdir(folder, { recursive: true })
  await writeFile(path, Buffer.from(file.bytes))
  await fromTheWeb(path).catch(() => {})
  return path
}
/** Like everything from there. The Mac passes it on to what's inside a zip, and asks before it runs something that has it. */
const fromTheWeb = (path: string) => promisify(execFile)('/usr/bin/xattr', ['-w', 'com.apple.quarantine', `0083;${Math.floor(Date.now() / 1_000).toString(16)};Kakite;`, path])

function checked(file: InHand): InHand {
  if (!/^[0-9a-f-]{36}$/.test(file.id) || !A_KIND.test(file.kind)) throw new Error('not a file of ours')
  return file
}

const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
/** The one they opened from here, when it isn't any more how they got it. */
async function changedOf(id: string) {
  const had = kept().files?.[id], bytes = had && (await readFile(had.path).catch(() => undefined))
  return bytes && digest(bytes) !== had.was ? { path: had.path, bytes } : undefined
}
const remember = (id: string, it: { path: string; was: string }, not: string[] = []) => keep({ files: Object.fromEntries([...Object.entries(kept().files ?? {}).filter(([its]) => its !== id && !not.includes(its)), [id, it]].slice(-MOST_REMEMBERED)) })

export async function openFile(file: InHand): Promise<'opened' | 'shown'> {
  const { id, kind, bytes } = checked(file), had = kept().files?.[id]?.path, isThere = had !== undefined && existsSync(had), path = isThere ? had : await saveForThem(file)
  if (!isThere) remember(id, { path, was: digest(new Uint8Array(bytes)) })
  await fromTheWeb(path).catch((error: unknown) => { if (runsWhenOpened(kind)) throw error })
  return openThere(path, kind)
}
async function openThere(path: string, kind: string): Promise<'opened' | 'shown'> {
  if (!runsWhenOpened(kind) && !(await shell.openPath(path))) return 'opened'
  // Or there's no app here that opens it.
  shell.showItemInFolder(path)
  return 'shown'
}

export async function printFile(file: InHand): Promise<'printed' | 'opened'> {
  const window = kakiteWindow(), theirs = await changedOf(checked(file).id), goesOnPaper = theirs && canPrint({ kind: kindOf(theirs.path) })
  // What we have for the printer is how it was before they changed it.
  if (theirs && !goesOnPaper) { await openThere(theirs.path, kindOf(theirs.path)); return 'opened' }
  if (!window || !(await printThis(theirs?.path ?? (await saveForNow(file)), file.name, window))) throw new Error('it can’t go on paper')
  return 'printed'
}
const kindOf = (path: string) => extname(path).slice(1).toLowerCase()

export async function shareFile(file: InHand): Promise<void> {
  const path = (await changedOf(checked(file).id))?.path ?? (await saveForNow(file)), window = kakiteWindow()
  await new Promise<void>((closed) => { new ShareMenu({ filePaths: [path] }).popup({ ...(window && { browserWindow: window }), callback: () => closed() }) })
}

export async function fileNow(id: string): Promise<'same' | 'changed' | 'gone'> {
  const had = kept().files?.[id]
  return had && !existsSync(had.path) ? 'gone' : (await changedOf(id)) ? 'changed' : 'same'
}

/** How big its first page is drawn, and how clear. */
const LOOK = { width: 1200, height: 1200 }, CLEAR = 82
/** Which of theirs was handed over last. They can have changed it again since. */
const handed = new Map<string, string>()
export async function theirFile(id: string): Promise<{ bytes: ArrayBuffer; picture?: ArrayBuffer } | null> {
  const theirs = await changedOf(id)
  if (!theirs) return null
  handed.set(id, digest(theirs.bytes))
  const looks = await nativeImage.createThumbnailFromPath(theirs.path, LOOK).then((it) => it.toJPEG(CLEAR), () => undefined)
  return { bytes: alone(theirs.bytes), ...(looks?.length && { picture: alone(looks) }) }
}
/** Without the rest of the memory it lies in. */
const alone = (bytes: Buffer) => new Uint8Array(bytes).buffer
export function fileBecame(id: string, its: string): void {
  const had = kept().files?.[id], was = handed.get(id)
  if (had && was) remember(its, { path: had.path, was }, [id])
}
