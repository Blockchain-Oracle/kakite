// The files Kakite made for somebody, in the hands of this Mac: opened in the app they always use, printed, and given to other apps.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { InHand } from '@kakite/core/device'
import { A_KIND, fileNameOf, runsWhenOpened } from '@kakite/core/files'
import { app, shell, ShareMenu } from 'electron'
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

export async function openFile(file: InHand): Promise<'opened' | 'shown'> {
  const { id, kind } = checked(file), had = kept().files?.[id], path = had && existsSync(had) ? had : await saveForThem(file)
  if (path !== had) keep({ files: Object.fromEntries([...Object.entries(kept().files ?? {}).filter(([its]) => its !== id), [id, path]].slice(-MOST_REMEMBERED)) })
  await fromTheWeb(path).catch((error: unknown) => { if (runsWhenOpened(kind)) throw error })
  if (!runsWhenOpened(kind) && !(await shell.openPath(path))) return 'opened'
  // Or there's no app here that opens it.
  shell.showItemInFolder(path)
  return 'shown'
}

export async function printFile(file: InHand): Promise<void> {
  const window = kakiteWindow()
  if (!window || !(await printThis(await saveForNow(checked(file)), file.name, window))) throw new Error('it can’t go on paper')
}

export async function shareFile(file: InHand): Promise<void> {
  const path = await saveForNow(checked(file)), window = kakiteWindow()
  await new Promise<void>((closed) => { new ShareMenu({ filePaths: [path] }).popup({ ...(window && { browserWindow: window }), callback: () => closed() }) })
}
