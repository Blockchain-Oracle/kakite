// The film that's on its way to somebody. It has to be a real file to be pasted, shared or dragged, so it's one in a folder of ours,
// and gone again after a day: an app may still be sending it long after it was put there.
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow, nativeImage, ShareMenu, type WebContents } from 'electron'
import type { Requests } from '@app/core/mac/contract'
import { copyFile } from './mac'
import { putFile } from './place'

const KEPT_FOR_MS = 24 * 3_600_000
const STILL_WIDTH = 160

let held: { path: string; still: Electron.NativeImage } | undefined
const folder = () => join(app.getPath('temp'), 'films to send')

/** A name another app shows, so nothing in it may mean a folder. */
const safe = (name: string) => name.replaceAll(/[/\\:\p{Cc}]/gu, ' ').replace(/^\.+/, '').trim() || 'film.mp4'

export async function forgetOldFilms() {
  const names = await readdir(folder()).catch(() => [])
  await Promise.all(
    names.map(async (name) => {
      const path = join(folder(), name)
      const { mtimeMs } = await stat(path)
      if (Date.now() - mtimeMs > KEPT_FOR_MS) await rm(path, { recursive: true, force: true })
    }),
  ).catch(() => {})
}

export async function holdFilm({ name, film, still }: Requests['holdFilm']['ask']) {
  // Its own folder, so it keeps its name even when they send two of them.
  const place = join(folder(), crypto.randomUUID())
  await mkdir(place, { recursive: true })
  const path = join(place, safe(name))
  await writeFile(path, film)
  held = { path, still: nativeImage.createFromBuffer(Buffer.from(still)).resize({ width: STILL_WIDTH }) }
  return null
}

const theFilm = () => {
  if (!held) throw new Error('no film is held')
  return held
}

export const putFilm = () => putFile(theFilm().path)
export const copyFilm = async () => {
  await copyFile(theFilm().path)
  return null
}
export function shareFilm(from: WebContents) {
  const window = BrowserWindow.fromWebContents(from)
  if (window) new ShareMenu({ filePaths: [theFilm().path] }).popup({ window })
  return null
}
export function dragFilm(from: WebContents) {
  const { path, still } = theFilm()
  from.startDrag({ file: path, icon: still })
  return null
}
