// Files of theirs by their name. The Mac's own index says where they lie, and that never leaves this file: the pages only get a name, a folder and a day.
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { lstat } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, sep } from 'node:path'
import {
  filesMeant,
  toLookFor,
  type Candidate,
  type FilesHere,
  type FindsFiles,
  type FoundFile,
  type ToFind,
} from '@kakite/core/files/found'
import { asFolder, isTheirFile } from '@kakite/core/files/where'
import { app, shell } from 'electron'
import { drawn } from './drawn.ts'
import { keep, kept } from './kept.ts'
import { findFiles, openThis } from './mac.ts'

const FOLDER_LIST = 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_FilesAndFolders',
  /** "My latest download" is nearly always of these days. */ LATELY_DAYS = 30,
  /** It's shown small, beside two others. */ SMALL = { width: 400, height: 400 }

/** The ones the pages were told of, until Kakite is closed. */
const given = new Map<string, string>(),
  ids = new Map<string, string>()
function idOf(path: string) {
  const id = ids.get(path) ?? randomUUID()
  ids.set(path, id)
  given.set(id, path)
  return id
}
export const pathOf = (id: string) => given.get(id)

const home = () => app.getPath('home')
/** Somebody programs there. Looked up once for each folder, because there are thousands of files in one. */
function newWorkPlaces() {
  const known = new Map<string, boolean>()
  const isWork = (folder: string): boolean => {
    const had = known.get(folder)
    if (had !== undefined) return had
    const is = folder.startsWith(home() + sep) && (existsSync(join(folder, '.git')) || isWork(dirname(folder)))
    known.set(folder, is)
    return is
  }
  return isWork
}
type OnDisk = Awaited<ReturnType<typeof findFiles>>['files'][number]
function asFile({ path, isFolder, at }: OnDisk, isWork: (folder: string) => boolean): Candidate {
  const folder = dirname(path),
    above = dirname(folder),
    // A folder called "Tax 2.0" has no kind.
    dot = isFolder ? '' : extname(path)
  return {
    id: path,
    name: basename(path, dot),
    kind: dot.slice(1).toLowerCase(),
    folder: asFolder(basename(folder)),
    ...(above.startsWith(home() + sep) && { inside: asFolder(basename(above)) }),
    at: new Date(at).toISOString(),
    ...(isWork(folder) && { isWork: true }),
  }
}
async function everyOne({ name, kind, in: place, newest }: ToFind): Promise<{ files: Candidate[]; isShut: boolean }> {
  const ask = (days?: number) => findFiles({ words: toLookFor(name), kind, place, days }),
    first = await ask(newest ? LATELY_DAYS : undefined),
    { files, shut } = newest && !first.files.length ? await ask() : first,
    isWork = newWorkPlaces()
  return {
    files: files
      .filter(({ path }) => isTheirFile(relative(home(), dirname(path)).split(sep), basename(path)))
      .map((one) => asFile(one, isWork)),
    isShut: shut.length > 0,
  }
}

/** So many are ever handed over. Beyond the first few they're only counted. */
const MOST_GIVEN = 50
export const finds: FindsFiles = {
  may: async () => (kept().looksInFiles ? 'yes' : 'asks'),
  async look(of): Promise<FilesHere> {
    const { files, isShut } = await everyOne(of),
      had = new Map(Object.entries(kept().files ?? {}).map(([id, { path }]) => [path, id]))
    if (!kept().looksInFiles) keep({ looksInFiles: true })
    return {
      files: filesMeant(files, of)
        .slice(0, MOST_GIVEN)
        .map(({ id: path, ...file }) => {
          const ours = had.get(path)
          return { id: idOf(path), ...file, ...(ours && { ours }) }
        }),
      ...(isShut && { isShut: true }),
    }
  },
  async looks(id) {
    const path = pathOf(id)
    return (path && (await drawn(path, SMALL))) || null
  },
  async open(id) {
    const path = pathOf(id)
    if (!path || !existsSync(path)) return 'gone'
    const { opened } = await openThis(path)
    if (opened) return 'opened'
    shell.showItemInFolder(path)
    return 'shown'
  },
  async show(id) {
    const path = pathOf(id)
    if (path) shell.showItemInFolder(path)
  },
  allow: () => void shell.openExternal(FOLDER_LIST),
}

/** Files that are called like one that isn't any more where it was, the newest first. */
export async function calledLike(name: string, kind: string): Promise<(FoundFile & { path: string })[]> {
  const { files } = await everyOne({ name, kind: 'any', newest: false, fits: 'whole' }).catch(() => ({ files: [] })),
    same = filesMeant(
      files.filter((one) => one.kind === kind),
      { name, newest: false, fits: 'whole' },
    )
  return same.map(({ id: path, ...file }) => ({ id: idOf(path), ...file, path }))
}
/** As the Mac knows it, whatever it's called. */
export const whichOne = (path: string) =>
  lstat(path).then(
    ({ ino, birthtimeMs: born }) => ({ ino, born }),
    () => undefined,
  )
