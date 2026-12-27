// Every request from our screens comes through here: only from our own pages, only what's on the list, and only in the right shape.
import { execFile } from 'node:child_process'
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { app, clipboard, ipcMain, shell, systemPreferences, type WebContents } from 'electron'
import { type Permissions, type RequestName, REQUESTS, type Requests } from '@app/core/mac/contract'
import { keepCalling } from './calls'
import { allowedApps, answerLetter, letters, openLetter, planned, turnOnApp } from './apps'
import { keepReading, openHome } from './home'
import { changeKey, changeWayKey, holdKeys, listenForEscape, press } from './keys'
import { addEvent, addReminder, mayInsert, removeEvent, removeReminder } from './mac'
import { isOurs } from './origin'
import { drawMenus } from './menu'
import { notesLooks, notesSetup, shareNotes } from './notes'
import { mayFilm } from './permissions'
import { catchPointer, drag, hideForAnHour, panelWindow, screenNow, setMode } from './panel'
import { offerCaptionsAgain } from './playing'
import { shareSaved, showSaved } from './files'
import { copyFilm, dragFilm, holdFilm, putFilm, shareFilm } from './outgoing'
import { allowTyping, fillForm, frontHere, icon, newLine, nowIn, pressSend, put, putOver, selectedText, swapPut, undoPut } from './place'
import { changeSettings, settings } from './settings'
import { macShortcuts, runMacShortcut, showMacShortcut } from './shortcuts'
import { checkForUpdate, setBusy, updateNow, updateState } from './updates'
import { mayWait } from './waves'

type Handlers = { [Name in RequestName]: (input: Requests[Name]['ask'], from: WebContents) => Requests[Name]['answer'] | Promise<Requests[Name]['answer']> }

const PRIVACY = 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_'
const PANE = { camera: 'Camera', typing: 'Accessibility', reminders: 'Reminders', calendar: 'Calendars', mail: 'Automation', screen: 'ScreenCapture', microphone: 'Microphone', sound: 'AudioCapture' }
const APP = { reminders: 'x-apple-reminderkit://', calendar: 'ical://', shortcuts: 'shortcuts://' }

const MAIL_APP = '/System/Applications/Mail.app'

const cameraNow = (): Permissions['camera'] => {
  const status = systemPreferences.getMediaAccessStatus('camera')
  return status === 'granted' ? 'yes' : status === 'not-determined' ? 'unasked' : 'no'
}

/** The Mac's own crosshair, and one picture of what they drew round. Nothing is kept. */
async function pointAt() {
  const file = join(app.getPath('temp'), `${crypto.randomUUID()}.png`)
  try {
    await promisify(execFile)('/usr/sbin/screencapture', ['-i', '-x', '-t', 'png', file])
    return { picture: (await readFile(file)).toString('base64'), isRefused: false }
  } catch {
    return { isRefused: systemPreferences.getMediaAccessStatus('screen') !== 'granted' }
  } finally {
    await rm(file, { force: true })
  }
}

const done = (work: void | Promise<void>) => Promise.resolve(work).then(() => null)

const handlers: Handlers = {
  settings: () => settings(),
  changeSettings: (part) => changeSettings(part),
  changeKey: ({ which, keys }) => changeKey(which, keys),
  changeWayKey: ({ way, keys }) => changeWayKey(way, keys),
  holdKeys: (isOn) => done(holdKeys(isOn)),
  screen: () => screenNow(),
  mode: (mode) => {
    setMode(mode)
    listenForEscape(mode === 'busy')
    setBusy(mode !== 'resting')
    return null
  },
  catchPointer: (isOn) => done(catchPointer(isOn)),
  drag: (to) => done(drag(to)),
  hideForAnHour: () => done(hideForAnHour()),
  target: async () => (await nowIn()) ?? null,
  put,
  holdFilm,
  putFilm,
  copyFilm,
  shareFilm: (_, from) => shareFilm(from),
  dragFilm: (_, from) => dragFilm(from),
  fillForm,
  undoPut,
  newLine,
  pressSend,
  frontHere,
  mayWait,
  sign: (about) => done(press('sign', about)),
  swapPut: ({ old, new: next }) => swapPut(old, next),
  putOver: ({ old, new: next }) => putOver(old, next),
  allowTyping,
  copy: (text) => done(clipboard.writeText(text)),
  paste: () => clipboard.readText(),
  selection: selectedText,
  pointAt,
  icon,
  addReminder,
  removeReminder,
  addEvent,
  removeEvent,
  turnOnApp,
  letters,
  answerLetter,
  openLetter,
  planned,
  openApp: (name) => done(name === 'mail' ? shell.openPath(MAIL_APP).then(() => undefined) : shell.openExternal(APP[name])),
  macShortcuts,
  runMacShortcut,
  showMacShortcut: (id) => done(showMacShortcut(id)),
  askCamera: mayFilm,
  // Only asks macOS once they've turned it on: the question alone makes newer Macs list us as refused.
  permissions: async () => ({ camera: cameraNow(), putsIn: settings().putsIn ? ((await mayInsert(undefined)) ? 'yes' : 'no') : 'unasked', ...(await allowedApps()) }),
  openPane: (pane) => done(shell.openExternal(`${PRIVACY}${PANE[pane]}`)),
  openHome: (place) => {
    openHome(place)
    return null
  },
  reading: ({ isOn, done: name }) => done(keepReading(isOn, name)),
  // The second part says that somebody has just pressed something.
  willHear: async () => {
    await panelWindow()?.webContents.executeJavaScript('undefined', true)
    return null
  },
  calling: (what) => {
    keepCalling(what)
    if (what) offerCaptionsAgain()
    drawMenus()
    return null
  },
  showSaved: () => done(showSaved()),
  shareSaved: () => done(shareSaved()),
  // Switched off in the meantime: nothing may be written any more.
  shareNotes: (calls) => done(settings().sharesNotes ? shareNotes(calls) : undefined),
  notesLooks,
  openAtLogin: (isOn) => {
    app.setLoginItemSettings({ openAtLogin: isOn })
    return app.getLoginItemSettings().openAtLogin
  },
  about: () => ({ version: app.getVersion(), opensAtLogin: app.getLoginItemSettings().openAtLogin, update: updateState(), notesSetup: notesSetup() }),
  update: () => done(updateState().step === 'ready' ? updateNow() : checkForUpdate()),
}

const isListed = (name: unknown): name is RequestName => typeof name === 'string' && Object.hasOwn(REQUESTS, name)

export function answerRequests() {
  ipcMain.handle('ask', (event, name: unknown, input: unknown) => {
    if (!event.senderFrame || event.senderFrame.parent || !isOurs(event.senderFrame.url)) throw new Error('not one of our pages')
    if (!isListed(name)) throw new Error('not on the list')
    const asked = REQUESTS[name].safeParse(input ?? null)
    if (!asked.success) throw new Error(`wrong shape for ${name}`)
    return (handlers[name] as (input: unknown, from: WebContents) => unknown)(asked.data, event.sender)
  })
}
