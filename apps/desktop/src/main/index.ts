// The Mac app. It waits for your key, and does nothing until then.
import type { MacHeard } from '@kakite/core/hearing/mac'
import { app, ipcMain, shell, ShareMenu } from 'electron'
import type { Asked, Where } from '../contract.ts'
import { besidePlay, forgetPlays, heardPlays, isPlayHeard, lookAtPlays, playingNow, playWays, setPlayWays, stopPlay, watchPlays, writePlay } from './plays.ts'
import { besideCall, callNow, forgetCalls, heardSounds, hearCall, isHoldingMicrophone, letGoOfCalls, openHearingSwitch, ourMicrophone, putMicrophoneIn, setCallWays, stopHearingCall, takeMicrophoneOut, useMicrophone, watchCalls } from './calls.ts'
import { doHere, ITS_NAME } from './does.ts'
import { fileBecame, fileIsTheirs, fileNow, openFile, printFile, shareFile, theirFile } from './files.ts'
import { alsoOpened, freeKeys, holdEscape, keepKey, keyNow, learn, setKey, startKeys, type KeyName } from './key.ts'
import { keep, kept } from './kept.ts'
import { allHere, forgetHere, toldHere } from './known-here.ts'
import { pen, wipe as wipeGlass } from './glass.ts'
import { draw, drewRound, isDrawn, look, lookAnyway, pictureWithMarks, saveDrawing, showDrawing, signedAt, stopLooking, typesNow, wipe } from './look.ts'
import { addNever, never, setSees } from './never.ts'
import { canSay, copyWords, feed, forgetAll, forgetSelected, hear, hearClicks, hearMac, hearScrolls, keepPlace, mayType, putWords, say, stopHearing, stopSaying, whereTheyAre, type WhichEar } from './mac.ts'
import { makeAppMenu, showMenu } from './menu.ts'
import { isHere, presses, takeOver } from './pressing.ts'
import { comeDown, itsDisplay, keepClear, makeOver, pushAside, ring, setShown, setTouch, setTyping, stand, tellOver } from './over.ts'
import { hasStarted, keepNew, knowsWhatsNew, movesIn, newKakite, startAgain, whatsNew } from './new.ts'
import { isOurs, nameScheme, openPages } from './pages.ts'
import { CAMERA_LIST, dragOurselves, letMe, stopAsking } from './permission.ts'
import { tell } from './tell.ts'
import { hearBrowser, openBrowser, openPage, stopBrowser, takeApp, takePass } from './through-browser.ts'
import { kakiteWindow, openWindow, quiet, stepAside } from './window.ts'

/** Held for longer than this, letting go means "I'm done". */
const HELD_MS = 400
/** After a click the other app needs a moment to move its cursor. */
const CLICK_SETTLES_MS = 180

/** What was opened needs a moment to put its cursor somewhere. */
const OPENS_MS = 900

nameScheme()

let now: 'away' | 'there' | 'signing' = 'away', downAt = 0, isOnKakite = false, isWindowBusy = false, isBeside = false, isStanding = false, isCalling = false, holdsForSigner = false
const isSeen = () => now !== 'away' || isBeside || isStanding || isCalling
/** Every press is another question, maybe in another app. What was asked before it may not look there. */
let asks = 0

/** The app in front is looked at first: once Kakite is there, it's too late. */
async function start(what: 'start' | 'again') {
  asks += 1
  isHere()
  stopLooking()
  // In our own window, its own shape does it.
  if (kakiteWindow()?.isFocused()) return tell(kakiteWindow(), 'sign', null)
  const where = await here(), top = await comeDown(where.selected?.frame)
  tellOver(what, { ...where, top })
}

async function here(): Promise<Where> {
  const { cursor, name = '', selected } = await whereTheyAre(mayRead())
  signedAt(name, isOnKakite)
  return { cursor, app: name, ...(selected && { selected }) }
}

function pressed(name: KeyName, isDown: boolean) {
  if (name === 'sign' && !isDown) { if (now === 'signing' && performance.now() - downAt > HELD_MS) tellOver('done', null); return }
  if (!isDown) return
  if (name === 'stop') { takeOver(); void wipe(); return tellOver('stop', null) }
  if (name === 'again') return void start('again')
  if (now === 'signing') return tellOver('done', null)
  downAt = performance.now()
  void start('start')
}

async function clicked() {
  await new Promise((settled) => { setTimeout(settled, CLICK_SETTLES_MS) })
  tellOver('click', { cursor: (await whereTheyAre(mayRead())).cursor })
}

/** Before they've let it write for them, nothing of theirs is read. */
const mayRead = () => (kept().types ? never() : null)
/** A drawing can stay when Kakite has gone up again, and somebody can still be signing. As long as they're there, Escape takes them away, and what's under a drawing is remembered. */
function settle() {
  holdEscape(now !== 'away' || isDrawn() || holdsForSigner)
  if (now === 'away' && !isDrawn()) void forgetSelected()
}
const gone = () => { tellOver('wiped', null); settle() }

/** They want it, and the Mac lets it. The Mac isn't asked before they want it. */
const canType = async () => kept().types && mayType(process.pid)

const answers: { [Name in keyof Asked]: (...with_: Parameters<Asked[Name]>) => ReturnType<Asked[Name]> | Promise<ReturnType<Asked[Name]>> } = {
  async put(words, goes, old) {
    // They never asked for this yet, so the Mac isn't asked either.
    if (!kept().types) { await copyWords(words); return 'notAllowed' }
    return putWords(words, goes, old)
  },
  async putInBox(words) {
    if (!(await canType())) return 'out'
    await stepAside()
    const landed = await putWords(words, 'here')
    if (landed === 'in' || landed === 'unseen') return landed
    openWindow()
    return 'out'
  },
  share: (words) => new Promise((closed) => { const window = kakiteWindow(); new ShareMenu({ texts: [words] }).popup({ ...(window && { browserWindow: window }), callback: () => closed() }) }),
  async forget() { forgetCalls(); forgetPlays(); forgetHere(); await forgetAll() },
  async copy(words) { await copyWords(words) },
  async waitForClick(on) { await hearClicks(on) },
  now(is) { now = is; if (is === 'signing') isHere(); setShown(isSeen()); if (is === 'away') stopLooking(); settle() },
  beside(is) { isBeside = is; setShown(isSeen()) },
  stand(is, inCall) { isStanding = is; holdsForSigner = is && !inCall; const top = stand(is); setShown(isSeen()); settle(); return top },
  async calling(is) { const top = is && !isSeen() ? await comeDown() : null; isCalling = is; setShown(isSeen()); return top },
  hearCall: (language) => { void hearCall(language, (news) => tellOver('heard', news)) },
  async hearPage(language) { pageIs = 'window'; await hear({ ear: 'page', language }) },
  async hearHome(language) { pageIs = 'home'; await hear({ ear: 'page', language }) },
  async stopHearingHome() { if (pageIs === 'home') await stopHearing('page') },
  async feed(rate, sound) { await feed(rate, sound) },
  besideCall: () => besideCall(itsDisplay().workArea),
  // Only their own: the window doesn't stop what the shape listens to.
  stopHearing: () => {},
  async say(what) { await say(what) },
  async stopSaying() { await stopSaying() },
  canSay,
  playingNow,
  playWays,
  setPlayWays,
  writePlay,
  stopPlay,
  besidePlay: (its) => besidePlay(its, itsDisplay().workArea),
  callWays: () => kept().calls,
  setCallWays,
  microphone: ourMicrophone,
  putMicrophoneIn,
  takeMicrophoneOut,
  useMicrophone,
  openHearingSwitch,
  ring,
  here,
  look: (how) => { const its = asks; return look(how, () => now !== 'away' && asks === its) },
  async draw(marks, next, stays) {
    const placed = await draw(marks, stays, gone), top = await keepClear(placed.flatMap(({ box }) => (box ? [{ x: box[0], y: box[1], width: box[2], height: box[3] }] : [])), next)
    settle()
    return { isDrawn: placed.length > 0, ...(top && { top }) }
  },
  wipe,
  async pen(on) { if (on) await pen(on, itsDisplay()); else await wipeGlass() },
  async drewRound(path, box) { await drewRound(path, box, gone); tellOver('round', null) },
  pictureWithMarks,
  saveDrawing,
  showDrawing: () => { showDrawing() },
  lookAnyway: (how) => { lookAnyway(how) },
  sees: () => kept().sees,
  knownHere: allHere,
  toldHere,
  forgetHere(name) { forgetHere(name); return allHere() },
  setSees(change) { setSees(change); return kept().sees },
  async addNever() { const window = kakiteWindow(); if (window) await addNever(window); return kept().sees },
  touch: (on) => { isOnKakite = on; setTouch(on) },
  aside: pushAside,
  typing: (on) => { typesNow(on); setTyping(on) },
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
  openBrowser: () => { openBrowser() },
  stopBrowser,
  takePass,
  openPage: (to) => { openPage(to) },
  takeApp,
  newKakite,
  startAgain: () => { startAgain() },
  busy: (is) => { isWindowBusy = is },
  itsName: () => ITS_NAME,
  doHere,
  // In Kakite's own window there's no document behind it that they meant.
  async keepPlace(job, isNow = false) {
    if (isNow) await new Promise((opened) => { setTimeout(opened, OPENS_MS) })
    if (!kakiteWindow()?.isFocused()) await keepPlace(job, isNow)
  },
  openFile,
  printFile,
  shareFile,
  fileNow,
  fileIsTheirs,
  theirFile,
  fileBecame,
  presses: (name, with_) => (presses[name] as (...with_: unknown[]) => unknown)(...with_),
  isHere,
  whatsNew,
  knowsWhatsNew,
}

/** The call is told to the shape, and what our own page hears to the window. Except when it's the shape itself that listens for their name. */
let pageIs: 'window' | 'home' = 'window'
const toItsPage = (from: WhichEar, news: MacHeard) => {
  if (from === 'app') return tellOver(isPlayHeard() ? 'playHeard' : 'heard', news)
  if (pageIs !== 'home') return tell(kakiteWindow(), 'pageHeard', news)
  tellOver('homeHeard', news)
  // Whether it can hear their name at all is asked where they switch it on, and that's the window.
  if ('ear' in news) tell(kakiteWindow(), 'homeHeard', news)
}

function listen() {
  ipcMain.handle('ask', (from, name: keyof Asked, ...with_: unknown[]) => {
    if (!isOurs(from.senderFrame?.url ?? '') || !Object.hasOwn(answers, name)) throw new Error('not for you')
    if (name === 'stopHearing') return from.sender === kakiteWindow()?.webContents ? (pageIs === 'window' ? stopHearing('page') : undefined) : stopHearingCall()
    return (answers[name] as (...with_: unknown[]) => unknown)(...with_)
  })
  ipcMain.on('drag', ({ sender, senderFrame }) => { if (isOurs(senderFrame?.url ?? '')) dragOurselves(sender) })
  hearMac(({ key, learned, also, click, scroll, hands, sounds, plays, heard, ear, loud, piece, voice }) => {
    if (key) pressed(key.name as KeyName, key.isDown)
    if (learned) tell(kakiteWindow(), 'pressed', learned.key)
    if (also) alsoOpened(also.app)
    if (click) void clicked()
    // Kakite's own shape is theirs to touch: "Stop" is on it.
    if (hands && !isOnKakite) takeOver()
    // A call first: while there's one, nothing else is heard.
    if (sounds) { heardSounds(sounds.apps); heardPlays(sounds.apps) }
    if (plays) tellOver('playing', plays)
    if (voice) tellOver('voiced', voice)
    if (heard) toItsPage(heard.ear, { heard })
    if (ear) toItsPage(ear.ear, { ear })
    if (loud) toItsPage(loud.ear, { loud })
    if (piece) toItsPage(piece.ear, { piece })
    // A long answer of ours can be scrolled too.
    if (scroll) void (isOnKakite ? hearScrolls(true) : wipe())
  })
}

// Never `await` this at the top of the file: the app then hangs at the start.
if (!app.requestSingleInstanceLock()) app.quit()
else {
  hearBrowser()
  app.on('second-instance', () => openWindow())
  app.on('activate', () => openWindow())
  // Closing the window isn't leaving. The key still works.
  app.on('window-all-closed', () => {})
  // Before they sign anything in there. The camera of a call would read it too, and say it to everybody.
  app.on('browser-window-focus', (_, window) => { if (window === kakiteWindow()) tellOver('inKakite', true) })
  app.on('browser-window-blur', (_, window) => { if (window === kakiteWindow()) tellOver('inKakite', false) })
  // Their own microphone comes back first. Asked to close a second time, it stays half open when a signal began it, so then it just ends.
  app.on('before-quit', (quits) => { if (!isHoldingMicrophone()) return; quits.preventDefault(); void letGoOfCalls().finally(() => app.exit()) })
  void app.whenReady().then(async () => {
    if (await movesIn()) return
    const { opensQuietly } = hasStarted(), menu: Parameters<typeof showMenu>[0] = { sign: () => void start('start'), again: () => void start('again') }, drawMenu = () => { if (!quiet) showMenu(menu) }
    // Before everything else: if something further down breaks, the next version can still put it right.
    keepNew({ isBusy: () => now !== 'away' || callNow() !== null || (isWindowBusy && Boolean(kakiteWindow())), isThere: () => isDrawn() || Boolean(kakiteWindow()) }, (version) => { tell(kakiteWindow(), 'newKakite', version); menu.startAgain = () => startAgain(); drawMenu() })
    makeAppMenu()
    openPages()
    listen()
    await makeOver()
    drawMenu()
    if (!quiet) await startKeys()
    // Kakite may be open in the middle of something else. Then the shape stays where it is.
    await watchCalls(async (call) => { menu.call = call ? { name: call.name, sign: () => tellOver('signCall', null) } : undefined; drawMenu(); lookAtPlays(); tellOver('call', { call, ways: kept().calls, ...(call && !isSeen() && { top: await comeDown() }) }) }).catch((error) => { console.error('can’t notice calls:', error) })
    watchPlays({ plays: (now_) => tellOver('plays', now_), offers: (app_) => tellOver('offerPlay', app_), newest: (app_) => { menu.play = app_ && { name: app_.name, sign: () => tellOver('signPlay', app_) }; drawMenu() } })
    if (!opensQuietly) openWindow()
  })
}
