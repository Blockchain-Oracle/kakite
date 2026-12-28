// The Mac app. It waits for your key, and does nothing until then.
import { app, ipcMain, shell } from 'electron'
import type { Asked, Where } from '../contract.ts'
import { alsoOpened, freeKeys, holdEscape, keepKey, keyNow, learn, setKey, startKeys, type KeyName } from './key.ts'
import { keep, kept } from './kept.ts'
import { copyWords, forgetAll, forgetSelected, hearClicks, hearMac, mayType, putWords, whereTheyAre } from './mac.ts'
import { makeAppMenu, showMenu } from './menu.ts'
import { comeDown, makeOver, pushAside, setShown, setTouch, setTyping, tellOver } from './over.ts'
import { isOurs, nameScheme, openPages } from './pages.ts'
import { CAMERA_LIST, dragOurselves, letMe, stopAsking } from './permission.ts'
import { tell } from './tell.ts'
import { kakiteWindow, openWindow, quiet } from './window.ts'

/** Held for longer than this, letting go means "I'm done". */
const HELD_MS = 400
/** After a click the other app needs a moment to move its cursor. */
const CLICK_SETTLES_MS = 180

nameScheme()

let now: 'away' | 'there' | 'signing' = 'away', downAt = 0

/** The app in front is looked at first: once Kakite is there, it's too late. */
async function start(what: 'start' | 'again') {
  // In our own window, its own shape does it.
  if (kakiteWindow()?.isFocused()) return tell(kakiteWindow(), 'sign', null)
  const where = await here(), top = await comeDown(where.selected?.frame)
  tellOver(what, { ...where, top })
}

async function here(): Promise<Where> {
  const { cursor, name = '', selected } = await whereTheyAre(kept().types)
  return { cursor, app: name, ...(selected && { selected }) }
}

function pressed(name: KeyName, isDown: boolean) {
  if (name === 'sign' && !isDown) { if (now === 'signing' && performance.now() - downAt > HELD_MS) tellOver('done', null); return }
  if (!isDown) return
  if (name === 'stop') return tellOver('stop', null)
  if (name === 'again') return void start('again')
  if (now === 'signing') return tellOver('done', null)
  downAt = performance.now()
  void start('start')
}

async function clicked() {
  await new Promise((settled) => { setTimeout(settled, CLICK_SETTLES_MS) })
  tellOver('click', { cursor: (await whereTheyAre(kept().types)).cursor })
}

/** They want it, and the Mac lets it. The Mac isn't asked before they want it. */
const canType = async () => kept().types && mayType(process.pid)

const answers: { [Name in keyof Asked]: (...with_: Parameters<Asked[Name]>) => ReturnType<Asked[Name]> | Promise<ReturnType<Asked[Name]>> } = {
  async put(words, goes, old) {
    // They never asked for this yet, so the Mac isn't asked either.
    if (!kept().types) { await copyWords(words); return 'notAllowed' }
    return putWords(words, goes, old)
  },
  async forget() { await forgetAll() },
  async copy(words) { await copyWords(words) },
  async waitForClick(on) { await hearClicks(on) },
  now(is) { now = is; setShown(is !== 'away'); holdEscape(is !== 'away'); if (is === 'away') void forgetSelected() },
  here,
  touch: (on) => { setTouch(on) },
  aside: pushAside,
  typing: (on) => { setTyping(on) },
  letMe: () => letMe(() => { tellOver('allowed', null); tell(kakiteWindow(), 'types', true) }),
  async stopAsking() { stopAsking(); tell(kakiteWindow(), 'types', await canType()) },
  open: (path) => { openWindow(path) },
  openCameraSwitch: () => { void shell.openExternal(CAMERA_LIST) },
  types: canType,
  async setTypes(types) { keep({ types }); if (types && !(await canType())) tellOver('letMe', { top: await comeDown() }) },
  key: keyNow,
  setKey,
  keepKey,
  learnKey: learn,
  freeKeys,
}

function listen() {
  ipcMain.handle('ask', (from, name: keyof Asked, ...with_: unknown[]) => {
    if (!isOurs(from.senderFrame?.url ?? '') || !Object.hasOwn(answers, name)) throw new Error('not for you')
    return (answers[name] as (...with_: unknown[]) => unknown)(...with_)
  })
  ipcMain.on('drag', ({ sender, senderFrame }) => { if (isOurs(senderFrame?.url ?? '')) dragOurselves(sender) })
  hearMac(({ key, learned, also, click }) => {
    if (key) pressed(key.name as KeyName, key.isDown)
    if (learned) tell(kakiteWindow(), 'pressed', learned.key)
    if (also) alsoOpened(also.app)
    if (click) void clicked()
  })
}

// Never `await` this at the top of the file: the app then hangs at the start.
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => openWindow())
  app.on('activate', () => openWindow())
  // Closing the window isn't leaving. The key still works.
  app.on('window-all-closed', () => {})
  void app.whenReady().then(async () => {
    makeAppMenu()
    openPages()
    listen()
    await makeOver()
    if (!quiet) { showMenu({ sign: () => void start('start'), again: () => void start('again') }); await startKeys() }
    openWindow()
  })
}
