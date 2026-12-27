import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app, powerMonitor, systemPreferences } from 'electron'
import { APP_ID } from '@app/core/constants/app-id'
import { listenForTickets } from './connected'
import { watchDownloads } from './files'
import { isHomeOpen, openHome, openOutside } from './home'
import { listenForKeys } from './keys'
import { drawMenus } from './menu'
import { forgetOldFilms } from './outgoing'
import { declareSchemes, devUrl, isOurs, serveScreens } from './origin'
import { hearMicrophone, lookForCalls } from './calls'
import { listenToMac } from './mac'
import { createPanel, followScreen, followVideo, hideFromSharing, panelWindow, replacePanel } from './panel'
import { hearPlaying } from './playing'
import { NOTES_FLAG, stopSharing } from './notes'
import { lockPermissions } from './permissions'
import { answerRequests } from './requests'
import { answerForServer } from './server'
import { onSettings, settings } from './settings'
import { tell } from './tell'
import { keepUpToDate } from './updates'
import { tellWaiting, watchAway } from './waves'

declareSchemes()
app.setPath('userData', process.env.KAKITE_DATA ?? join(app.getPath('appData'), APP_ID))

app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    openOutside(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event) => {
    if (isOurs(event.url)) return
    event.preventDefault()
    openOutside(event.url)
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
})

const stopSigning = () => tell('key', { key: 'escape' }, panelWindow())

function watchMac() {
  powerMonitor.on('suspend', stopSigning)
  powerMonitor.on('lock-screen', stopSigning)
  watchAway()
  // Coming to an app on another screen brings the panel there, with nothing asking all the time.
  systemPreferences.subscribeWorkspaceNotification('NSWorkspaceDidActivateApplicationNotification', () => void followScreen())
  onSettings((next, before) => {
    tell('settings', next)
    if (next.hiddenFromSharing !== before.hiddenFromSharing) hideFromSharing(next.hiddenFromSharing)
    if (next.offersCalls !== before.offersCalls || next.offersCaptions !== before.offersCaptions || next.waves !== before.waves) lookForCalls()
    if (next.waves !== before.waves) tellWaiting()
    if (!next.sharesNotes) stopSharing()
    if (next.spot !== before.spot) void replacePanel()
    if (next.language !== before.language || next.signKey !== before.signKey || next.actKey !== before.actKey) drawMenus()
  })
}

async function start() {
  if (!devUrl) serveScreens()
  answerForServer()
  lockPermissions()
  watchDownloads()
  void forgetOldFilms()
  answerRequests()
  drawMenus()
  await createPanel()
  listenForKeys()
  listenToMac({
    video: followVideo,
    microphone: (apps) => {
      hearMicrophone(apps)
      tellWaiting()
    },
    playing: hearPlaying,
  })
  lookForCalls()
  watchMac()
  keepUpToDate(isHomeOpen)
  if (!settings().hasStarted) openHome('start')
}

if (process.argv.includes(NOTES_FLAG)) {
  // An AI app started us to ask about notes. The real app may be running, so this one stays away from its web storage.
  app.setPath('sessionData', mkdtempSync(join(tmpdir(), 'kakite-notes-')))
  app.disableHardwareAcceleration()
  app.dock?.hide()
  void import('./notes-server').then(({ serveNotes }) => serveNotes())
} else if (app.requestSingleInstanceLock()) {
  listenForTickets()
  app.on('second-instance', () => openHome())
  app.on('activate', () => app.isReady() && openHome())
  // Closing the window leaves the panel working.
  app.on('window-all-closed', () => {})
  // Not a top-level await: Electron only becomes ready once this file has finished running.
  void app.whenReady().then(start)
} else app.quit()
