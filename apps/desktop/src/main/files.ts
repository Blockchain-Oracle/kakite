// The files Kakite made for somebody, in the hands of this Mac: opened in the app they always use, printed, and given to other apps.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { mkdir, open, readFile, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { promisify } from 'node:util'
import type { InHand, ItsNow } from '@kakite/core/device/device'
import type { FoundFile, Opens } from '@kakite/core/files/found'
import { A_KIND, canPrint, fileNameOf, runsWhenOpened } from '@kakite/core/kept/file'
import { app, shell, ShareMenu } from 'electron'
import { alone, drawn } from './drawn.ts'
import { calledLike, pathOf, whichOne } from './find.ts'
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
  const whole = fileNameOf({ name, kind }),
    bare = whole.slice(0, -kind.length - 1)
  for (let i = 1; i <= MOST_ALIKE; i++) {
    const path = join(folder, i === 1 ? whole : `${bare} ${i}.${kind}`)
    try {
      await writeFile(path, Buffer.from(bytes), { flag: 'wx' })
      return path
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
  throw new Error('no room for that name')
}
/** Where everything they get lands. When they've told the Mac that Kakite may not go there, it has a folder of its own. */
const saveForThem = (file: InHand) =>
  saveIn(app.getPath('downloads'), file).catch(() => saveIn(join(app.getPath('home'), 'Kakite'), file))
/** Only to hand it on, so it keeps its plain name however often. What's in one never changes. The Mac clears this place by itself. */
async function saveForNow(file: InHand): Promise<string> {
  const folder = join(app.getPath('temp'), 'Kakite', file.id),
    path = join(folder, fileNameOf(file))
  await mkdir(folder, { recursive: true })
  await writeFile(path, Buffer.from(file.bytes))
  await fromTheWeb(path).catch(() => {})
  return path
}
/** Like everything from there. The Mac passes it on to what's inside a zip, and asks before it runs something that has it. */
const fromTheWeb = (path: string) =>
  promisify(execFile)('/usr/bin/xattr', [
    '-w',
    'com.apple.quarantine',
    `0083;${Math.floor(Date.now() / 1_000).toString(16)};Kakite;`,
    path,
  ])

function checked(file: InHand): InHand {
  if (!/^[0-9a-f-]{36}$/.test(file.id) || !A_KIND.test(file.kind)) throw new Error('not a file of ours')
  return file
}

const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
type Had = NonNullable<ReturnType<typeof kept>['files']>[string]
/** Most apps write a new file and put it in the place of the old one, and keep when it was made, to a few nanoseconds. */
const NEARLY_MS = 1
/** What lies where they opened it. Their own private letter can lie there by now, under the same name. So it's only taken for the same one when the Mac says so, and otherwise they're asked. Never through a link to somewhere else. */
async function liesThere(id: string): Promise<{ is: Exclude<ItsNow, 'gone'>; had: Had; bytes: Buffer } | undefined> {
  const had = kept().files?.[id],
    file =
      had &&
      (await open(had.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK).catch(() => undefined))
  if (!had || !file) return undefined
  try {
    const its = await file.stat()
    if (!its.isFile()) return undefined
    const bytes = await file.readFile(),
      isIt = its.ino === had.ino || (had.born !== undefined && Math.abs(its.birthtimeMs - had.born) < NEARLY_MS)
    return { is: digest(bytes) === had.was ? 'same' : isIt ? 'changed' : 'other', had, bytes }
  } finally {
    await file.close()
  }
}
/** The one they opened from here, when it isn't any more how they got it. */
async function changedOf(id: string) {
  const it = await liesThere(id)
  return it?.is === 'changed' ? { path: it.had.path, bytes: it.bytes } : undefined
}
const others = (id: string) => Object.entries(kept().files ?? {}).filter(([its]) => its !== id)
const remember = (id: string, it: Had) =>
  keep({ files: Object.fromEntries([...others(id), [id, it]].slice(-MOST_REMEMBERED)) })
/** It isn't any more where they opened it. They can have put it into another folder, or into two. The Mac knows which one it is, whatever it's called, and otherwise they're asked. */
async function whereNow(
  { name, kind }: InHand,
  had: Had,
): Promise<{ path: string } | { among: FoundFile[] } | undefined> {
  const all = await calledLike(name, kind)
  for (const { path } of all) {
    const its = await whichOne(path)
    if (its?.ino === had.ino || (its && had.born && Math.abs(its.born - had.born) < NEARLY_MS)) return { path }
  }
  if (all.length < 2) return all[0]
  return {
    among: await Promise.all(
      all.map(async ({ path, ...file }) => {
        const bytes = await readFile(path).catch(() => undefined)
        return { ...file, ...(bytes && digest(bytes) !== had.was && { isChanged: true as const }) }
      }),
    ),
  }
}
export async function openFile(file: InHand): Promise<'opened' | 'shown' | { among: FoundFile[] }> {
  const { id, kind, bytes } = checked(file),
    had = kept().files?.[id],
    was = await liesThere(id),
    now = had && !was ? await whereNow(file, had) : undefined
  if (now && 'among' in now) return now
  if (had && now) remember(id, { ...had, path: now.path })
  const there = now ? await liesThere(id) : was,
    path = there?.had.path ?? (await saveForThem(file))
  if (!there) remember(id, { path, was: digest(new Uint8Array(bytes)), ...(await whichOne(path)) })
  // It may be something of their own by now. They see what it is, and nothing is done to it.
  if (there?.is !== 'other')
    await fromTheWeb(path).catch((error: unknown) => {
      if (runsWhenOpened(kind)) throw error
    })
  return openThere(path, kind)
}
/** They said which one it is now. From here on it's that one. */
export async function fileIsAt(id: string, found: string): Promise<Opens> {
  const had = kept().files?.[id],
    path = pathOf(found),
    now = path && (await whichOne(path))
  if (!had || !path || !now) return 'gone'
  remember(id, { ...had, path, ...now })
  return openThere(path, kindOf(path))
}
async function openThere(path: string, kind: string): Promise<'opened' | 'shown'> {
  if (!runsWhenOpened(kind) && !(await shell.openPath(path))) return 'opened'
  // Or there's no app here that opens it.
  shell.showItemInFolder(path)
  return 'shown'
}

export async function printFile(file: InHand): Promise<'printed' | 'opened'> {
  const window = kakiteWindow(),
    theirs = await changedOf(checked(file).id),
    goesOnPaper = theirs && canPrint({ kind: kindOf(theirs.path) })
  // What we have for the printer is how it was before they changed it.
  if (theirs && !goesOnPaper) {
    await openThere(theirs.path, kindOf(theirs.path))
    return 'opened'
  }
  if (!window || !(await printThis(theirs?.path ?? (await saveForNow(file)), file.name, window)))
    throw new Error('it can’t go on paper')
  return 'printed'
}
const kindOf = (path: string) => extname(path).slice(1).toLowerCase()

export async function shareFile(file: InHand): Promise<void> {
  const path = (await changedOf(checked(file).id))?.path ?? (await saveForNow(file)),
    window = kakiteWindow()
  await new Promise<void>((closed) => {
    new ShareMenu({ filePaths: [path] }).popup({ ...(window && { browserWindow: window }), callback: () => closed() })
  })
}

export const fileNow = async (id: string): Promise<ItsNow> =>
  kept().files?.[id] ? ((await liesThere(id))?.is ?? 'gone') : 'same'
export async function fileIsTheirs(id: string, isIt: boolean): Promise<void> {
  const had = kept().files?.[id],
    now = had && isIt ? await whichOne(had.path) : undefined
  if (had && now) remember(id, { ...had, ...now })
  else keep({ files: Object.fromEntries(others(id)) })
}

/** Which of theirs was handed over last. They can have changed it again since. */
const handed = new Map<string, string>()
export async function theirFile(id: string): Promise<{ bytes: ArrayBuffer; picture?: ArrayBuffer } | null> {
  const theirs = await changedOf(id)
  if (!theirs) return null
  handed.set(id, digest(theirs.bytes))
  const looks = await drawn(theirs.path)
  return { bytes: alone(theirs.bytes), ...(looks && { picture: looks }) }
}
export const looksOfFile = async (file: InHand): Promise<ArrayBuffer | null> =>
  (await drawn(await saveForNow(checked(file)))) ?? null
export function fileBecame(id: string, its: string): void {
  const had = kept().files?.[id],
    was = handed.get(id)
  // The old one still knows of it too: from its page, what goes out is theirs, and never what they took out of it.
  if (had && was) remember(its, { ...had, was })
}
