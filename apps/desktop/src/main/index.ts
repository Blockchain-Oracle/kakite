import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { APP_ID } from '@app/core/constants/app-id'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { appUrl, declareScheme, devUrl, isOurs, serveScreens } from './origin'
import { lockPermissions } from './permissions'

const HOME_SIZE = { width: 960, height: 640, minWidth: 480, minHeight: 400 }

function openHome() {
  const home = new BrowserWindow({
    ...HOME_SIZE,
    title: PRODUCT_NAME,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  home.once('ready-to-show', () => home.show())
  void home.loadURL(appUrl)
}

declareScheme()
app.setPath('userData', join(app.getPath('appData'), APP_ID))

app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => {
    if (!isOurs(event.url)) event.preventDefault()
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
})

// Not a top-level await: Electron only becomes ready once this file has finished running.
void app.whenReady().then(() => {
  if (!devUrl) serveScreens()
  lockPermissions()
  openHome()
})

app.on('activate', () => {
  if (app.isReady() && BrowserWindow.getAllWindows().length === 0) openHome()
})
