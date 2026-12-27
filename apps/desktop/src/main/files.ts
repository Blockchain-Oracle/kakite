// Files people save from our screens: the Mac's own save box, then its own Share menu. A screen only knows whether it worked, never where it went.
import { app, BrowserWindow, session, ShareMenu, shell } from 'electron'
import { join } from 'node:path'
import { tell } from './tell'

let saved: string | undefined

export function watchDownloads() {
  session.defaultSession.on('will-download', (_event, item) => {
    item.setSaveDialogOptions({ defaultPath: join(app.getPath('downloads'), item.getFilename()) })
    item.once('done', (_done, state) => {
      if (state === 'completed') saved = item.getSavePath()
      tell('saved', state === 'completed' ? 'saved' : 'dropped')
    })
  })
}

export function showSaved() {
  if (saved) shell.showItemInFolder(saved)
}

export function shareSaved() {
  const window = BrowserWindow.getFocusedWindow()
  if (saved && window) new ShareMenu({ filePaths: [saved] }).popup({ window })
}
