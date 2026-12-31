// The Mac app. It waits for your key, and does nothing until then.
import { randomUUID } from 'node:crypto'
import type { MacHeard } from '@kakite/core/hearing/mac'
import { app, ipcMain, powerMonitor, ShareMenu } from 'electron'
import { connection } from './pages.ts'
import { appOffers } from './offers.ts'
import type { Asked, Call, Where } from '../contract.ts'
import {
  acceptPlay,
  besidePlay,
  forgetPlays,
  heardPlays,
  isPlayHeard,
  lookAtPlays,
  playingNow,
  playWays,
  setPlayWays,
  stopPlay,
  watchPlays,
  writePlay,
} from './plays.ts'
import {
  besideCall,
  callNow,
  forgetCalls,
  heardSounds,
  hearCall,
  isHoldingMicrophone,
  letGoOfCalls,
  isInACall,
  itIsACall,
  maybeCall,
  pathOf,
  openHearingSwitch,
  ourMicrophone,
  putMicrophoneIn,
  setCallWays,
  stopHearingCall,
  takeMicrophoneOut,
  useMicrophone,
  watchCalls,
} from './calls.ts'
import { doHere, ITS_NAME } from './does.ts'
import { fileBecame, fileIsTheirs, fileNow, openFile, printFile, shareFile, theirFile } from './files.ts'
import { alsoOpened, freeKeys, holdEscape, keepKey, keyNow, learn, setKey, startKeys, type KeyName } from './key.ts'
import { iconAt } from './icon.ts'
import { keep, kept } from './kept.ts'
import { allHere, forgetHere } from './known-here.ts'
import { pen, wipe as wipeGlass } from './glass.ts'
import {
  draw,
  drewRound,
  isDrawn,
  look,
  lookAnyway,
  pictureWithMarks,
  saveDrawing,
  showDrawing,
  signedAt,
  stopLooking,
  typesNow,
  wipe,
} from './look.ts'
import { addNever, never, setSees } from './never.ts'
import {
  checkInsertion,
  reviseInsertion,
  otherBox,
  canSay,
  clickedBox,
  copyWords,
  feed,
  focusNow,
  forgetAll,
  forgetSelected,
  hear,
  hearClicks,
  hearMac,
  hearScrolls,
  keepPlace,
  mayType,
  putWords,
  releaseTargets,
  say,
  stopHearing,
  stopSaying,
  watchMirroring,
  whereTheyAre,
  type WhichEar,
} from './mac.ts'
import { makeAppMenu, showMenu } from './menu.ts'
import { isHere, presses, takeOver } from './pressing.ts'
import {
  comeDown,
  itsDisplay,
  keepClear,
  makeOver,
  pushAside,
  ring,
  setShown,
  setTouch,
  setTyping,
  stand,
  tellOver,
} from './over.ts'
import { hasStarted, keepNew, knowsWhatsNew, movesIn, newKakite, startAgain, whatsNew } from './new.ts'
import { isOurs, nameScheme, openPages } from './pages.ts'
import { dragOurselves, letMe, openCameraSwitch, stopAsking } from './permission.ts'
import { tell } from './tell.ts'
import { hearBrowser, openBrowser, openPage, stopBrowser, takeApp, takePass } from './through-browser.ts'
import { kakiteWindow, openWindow, quiet, stepAside } from './window.ts'

// Tab and keyboard app switches don't generate a mouse event.
const FOCUS_INTERVAL_MS = 250
/** After a click the other app needs a moment to move its cursor. */
const CLICK_SETTLES_MS = 180

/** What was opened needs a moment to put its cursor somewhere. */
const OPENS_MS = 900

nameScheme()
if (quiet) app.setActivationPolicy('accessory')

let now: 'away' | 'there' | 'signing' = 'away',
  needsEscape = false,
  isOnKakite = false,
  isWindowBusy = false,
  isBeside = false,
  isStanding = false,
  isCalling = false,
  holdsForSigner = false,
  hasQuestion = false
const isSeen = () => now !== 'away' || isBeside || isStanding || isCalling
/** Every press is another question, maybe in another app. What was asked before it may not look there. */
let asks = 0,
  lookup = 0
let lastTarget: string | undefined
type PlacedResult = 'in' | 'unseen' | 'undone'
let placed: { id: string; finishDraft: (result: PlacedResult) => void } | undefined
let revoked = 0
const RECEIPT_LIMIT_MS = 40_000

// Only mark the draft after the opportunity to undo it.
function untilUndoCloses(id: string) {
  return new Promise<PlacedResult>((resolve) => {
    const timer = setTimeout(() => finishDraft('in'), RECEIPT_LIMIT_MS)
    function finishDraft(result: PlacedResult) {
      if (placed?.id === id) placed = undefined
      clearTimeout(timer)
      resolve(result)
    }
    placed = { id, finishDraft }
  })
}

/** The app in front is looked at first: once Kakite is there, it's too late. */
async function start(what: 'start' | 'again', fromLine?: boolean) {
  // With the camera open there's nothing to accept: they just sign.
  if (what === 'start' && now !== 'signing' && offers.visible()) {
    if (fromLine !== true) await offers.accept()
    return
  }
  offers.clear()
  if ((fromLine && audience().quiet) || locked() || (fromLine !== undefined && (isCalling || isStanding))) return
  if (what === 'start' && now === 'signing') {
    if (!fromLine) tellOver('done', null)
    return
  }
  const mine = ++asks
  isHere()
  stopLooking()
  // In our own window, its own shape does it.
  if (fromLine === undefined && kakiteWindow()?.isFocused()) return tell(kakiteWindow(), 'sign', null)
  if (windowCamera && kakiteWindow()) {
    if (!fromLine) tell(kakiteWindow(), 'sign', null)
    return
  }
  const where = await here(what === 'again'),
    top = await comeDown(where.selected?.frame)
  if ((fromLine && audience().quiet) || mine !== asks || locked() || (windowCamera && kakiteWindow())) return
  if (fromLine) tellOver('start', { ...where, top, peek: true })
  else tellOver(what, { ...where, top })
}

async function here(pin = false): Promise<Where> {
  const request = ++lookup
  lastTarget = undefined
  const { cursor, name = '', selected, target, app: pid } = await whereTheyAre(mayRead(), pin)
  if (lookup === request) lastTarget = target
  lastApp = pid
  signedAt(isOnKakite)
  return { cursor, app: name, ...(target && { target }), ...(selected && { selected }) }
}

function pressed(name: KeyName, isDown: boolean) {
  if (!isDown) return
  if (name === 'stop') {
    takeOver()
    void wipe()
    return tellOver('stop', null)
  }
  if (name === 'again') return void start('again')
  void start('start')
}

let lastApp: number | undefined,
  screenLocked = false,
  asleep = false,
  watching = 0
let windowCamera = false,
  needsBox = false,
  clickId = 0
const locked = () => screenLocked || asleep
let probe: ReturnType<typeof setTimeout> | undefined
// A meeting can keep presenting after the microphone goes quiet. Only the person
// presenting can lift their menu choice. Calls on their own silence private offers.
let mirrored: boolean | undefined,
  sharingChosen = false,
  twoWayAudio = false
function audience() {
  const sharing = sharingChosen || mirrored !== false
  return { sharing, quiet: sharing || twoWayAudio || callNow() !== null }
}
const offers = appOffers({
  free: () =>
    !locked() &&
    !audience().quiet &&
    // An open camera isn't in its way. If their hands are down is known in the page.
    now !== 'there' &&
    !isBeside &&
    !isStanding &&
    !isCalling &&
    !isDrawn() &&
    !(kakiteWindow() && (kakiteWindow()?.isFocused() || windowCamera || isWindowBusy)),
  tell: (offer) => tellOver('appOffer', offer),
  async begin(place, valid) {
    const mine = ++asks
    const top = await comeDown()
    const focus = await focusNow(kept().types)
    if (
      focus.app !== place.pid ||
      focus.cursor === 'password' ||
      focus.cursor === 'unknown' ||
      mine !== asks ||
      !valid()
    )
      return false
    ++lookup
    lastTarget = undefined
    lastApp = focus.app
    // A suggestion accepts signing only. No selection read, screen query,
    // automatic reply draft or command is implied by that press.
    tellOver('start', { app: place.app, cursor: focus.cursor, top, example: place.app })
    return true
  },
})
function tellAudience() {
  if (audience().quiet) {
    offers.clear()
    acceptPlay(null)
  }
  const next = audience()
  tell(kakiteWindow(), 'audience', next)
  tellOver('audience', next)
}
const power = () => {
  const paused = locked()
  if (paused) secure()
  tell(kakiteWindow(), 'power', paused)
  tellOver('power', paused)
}
function secure() {
  cancelChoice()
  offers.clear()
  acceptPlay(null)
  ++asks
  ++lookup
  ++revoked
  lastTarget = undefined
  placed?.finishDraft('unseen')
  watch(false)
  void releaseTargets()
  tellOver('secure', null)
}
function watch(on: boolean) {
  clearTimeout(probe)
  const mine = ++watching
  if (!on) return
  const poll = async () => {
    const focus = await focusNow(kept().types).catch(() => undefined)
    if (mine !== watching) return
    if (!focus || focus.cursor === 'password') return secure()
    if (focus.app !== lastApp) {
      lastApp = focus.app
      tellOver('fold', null)
    }
    probe = setTimeout(() => void poll(), FOCUS_INTERVAL_MS)
  }
  void poll()
}

const overState = () => now
const CHOOSE_BOX_MS = 20_000
type Chosen = { target: string; app: string }
let boxChoice: { finish: (destination?: Chosen) => void } | undefined
function cancelChoice() {
  boxChoice?.finish()
}

// A frontmost window is not consent to paste into it. Nothing is written
// until a new click hits an actual, empty-selection editor in that app.
function chooseBox(): Promise<Chosen | undefined> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(), CHOOSE_BOX_MS)
    function finish(destination?: Chosen) {
      if (boxChoice?.finish !== finish) return
      clearTimeout(timer)
      boxChoice = undefined
      ++clickId
      if (!needsBox) void hearClicks(false)
      resolve(destination)
    }
    boxChoice = { finish }
    void hearClicks(true, true).catch(() => finish())
  })
}

async function clicked() {
  if (isOnKakite) return
  const mine = watching,
    id = ++clickId,
    picking = boxChoice
  await new Promise((settled) => {
    setTimeout(settled, CLICK_SETTLES_MS)
  })
  if (id !== clickId || mine !== watching || locked()) return
  if (picking) {
    const field = await clickedBox(mayRead()).catch(() => undefined)
    if (id !== clickId || mine !== watching || locked() || picking !== boxChoice) return
    if (field?.cursor === 'password') return secure()
    if (field?.target && field.name && field.cursor === 'box') picking.finish({ target: field.target, app: field.name })
    else {
      const top = await comeDown()
      if (id === clickId && mine === watching && !locked() && picking === boxChoice)
        tellOver('chooseBox', { top, missed: true })
    }
    return
  }
  const focus = await (needsBox ? clickedBox(mayRead()) : focusNow(kept().types)).catch(() => undefined)
  if (id !== clickId || mine !== watching || locked()) return
  if (!focus || focus.cursor === 'password') return secure()
  tellOver('click', focus)
}

/** Before they've let it write for them, nothing of theirs is read. */
const mayRead = () => (kept().types ? never() : null)
/** A drawing can stay when Kakite has gone up again, and somebody can still be signing. As long as they're there, Escape takes them away, and what's under a drawing is remembered. */
function settle() {
  holdEscape(needsEscape || hasQuestion || isDrawn() || holdsForSigner)
  if (now === 'away' && !isDrawn()) void forgetSelected()
}
const gone = () => {
  tellOver('wiped', null)
  settle()
}

/** They want it, and the Mac lets it. The Mac isn't asked before they want it. */
const canType = async () => kept().types && mayType(process.pid)

const answers: {
  [Name in keyof Asked]: (
    ...with_: Parameters<Asked[Name]>
  ) => ReturnType<Asked[Name]> | Promise<ReturnType<Asked[Name]>>
} = {
  otherBox: (id, target) => !locked() && kept().types && otherBox(id, target, never()),
  receipt: (id) => (locked() || !kept().types ? null : checkInsertion(id, never())),
  async reviseInsertion(id, nextId, replacement) {
    const draft = placed?.id === id && now === 'there' && replacement === undefined ? placed : undefined
    // Pressed by them, so it's also done while others may be watching.
    if (locked() || !kept().types || (!draft && now !== 'signing')) return 'changed'
    if (draft) placed = undefined
    const result = await reviseInsertion(id, never(), nextId, replacement).catch(() => 'uncertain' as const)
    draft?.finishDraft(result === 'removed' ? 'undone' : 'unseen')
    return result
  },
  async put(words, goes, old, target, insertion) {
    if (locked() || (target && now !== 'signing' && !needsBox)) return 'cancelled'
    // They never asked for this yet, so the Mac isn't asked either.
    if (!kept().types) {
      await copyWords(words)
      return 'notAllowed'
    }
    return putWords(words, goes, old, target, insertion && { ...insertion, never: never() })
  },
  connection,
  cancelBox: cancelChoice,
  stopWriting: async () => {
    secure()
    await forgetAll()
  },
  async putInBox(words) {
    const window = kakiteWindow(),
      started = revoked
    if (placed || boxChoice || !window || now !== 'away' || !words.trim() || locked() || !(await canType()))
      return 'out'
    const top = await comeDown()
    if (started !== revoked || !kept().types || placed || boxChoice || locked() || now !== 'away') return 'out'
    if (!window.isFocused()) {
      openWindow()
      return 'activate'
    }
    offers.clear()
    app.hide()
    tellOver('chooseBox', { top, missed: false })
    const at = await chooseBox()
    if (started !== revoked) return 'out'
    if (locked() || overState() !== 'there' || !kept().types || !at) {
      if (!locked() && overState() !== 'signing') {
        tellOver('boxClosed', null)
        openWindow()
      }
      return 'out'
    }
    tellOver('putting', null)
    const mine = watching,
      id = randomUUID()
    const landed = await putWords(words, 'here', undefined, at.target, { id, never: never() }).catch(
      () => 'unseen' as const,
    )
    if (mine !== watching || locked() || !kept().types) return 'out'
    if (landed === 'in' && (await checkInsertion(id, never()).catch(() => null))) {
      if (mine !== watching || locked()) return 'out'
      const outcome = untilUndoCloses(id)
      tellOver('placed', { id, top, app: at.app })
      return outcome
    }
    tellOver('boxClosed', null)
    openWindow()
    return landed === 'in' || landed === 'unseen' ? 'unseen' : 'out'
  },
  share: (words) =>
    new Promise((closed) => {
      const window = kakiteWindow()
      new ShareMenu({ texts: [words] }).popup({ ...(window && { browserWindow: window }), callback: () => closed() })
    }),
  suggestions: (on) => offers.enable(on),
  offerVisible: (id, visible) => offers.show(id, visible),
  question(is) {
    hasQuestion = is
    settle()
  },
  acceptOffer: (id) => offers.accept(id),
  async forget() {
    secure()
    await forgetAll()
    await offers.enable(false)
    forgetCalls()
    forgetPlays()
    forgetHere()
  },
  async copy(words) {
    if (!locked()) await copyWords(words)
  },
  async waitForClick(on, box = false) {
    ++clickId
    needsBox = on && box
    await hearClicks(on || Boolean(boxChoice), kept().types && (needsBox || Boolean(boxChoice)))
  },
  now(is, escape = is !== 'away') {
    const changed = now !== is
    if (changed && now === 'signing') void releaseTargets()
    now = is
    if (is !== 'there') {
      cancelChoice()
      placed?.finishDraft('in')
    }
    if (changed && is !== 'away') offers.clear()
    needsEscape = escape
    if (changed) {
      if (is === 'signing') isHere()
      watch(is === 'signing')
      setShown(isSeen())
      if (is === 'away') stopLooking()
    }
    settle()
  },
  fromLine: (peek) => start('start', peek),
  restAt: () => comeDown(),
  windowCamera(active) {
    windowCamera = active
    if (active && now === 'signing') tellOver('done', null)
  },
  beside(is) {
    isBeside = is
    setShown(isSeen())
  },
  stand(is, inCall) {
    isStanding = is
    holdsForSigner = is && !inCall
    const top = stand(is)
    setShown(isSeen())
    settle()
    return top
  },
  async calling(is) {
    const top = is && !isSeen() ? await comeDown() : null
    isCalling = is
    setShown(isSeen())
    return top
  },
  hearCall: (language) => {
    void hearCall(language, (news) => tellOver('heard', news))
  },
  async hearPage(language) {
    pageIs = 'window'
    await hear({ ear: 'page', language })
  },
  async hearHome(language) {
    pageIs = 'home'
    await hear({ ear: 'page', language })
  },
  async stopHearingHome() {
    if (pageIs === 'home') await stopHearing('page')
  },
  async feed(rate, sound) {
    await feed(rate, sound)
  },
  besideCall: () => besideCall(itsDisplay().workArea),
  // Only their own: the window doesn't stop what the shape listens to.
  stopHearing: () => {},
  async say(what) {
    await say(what)
  },
  async stopSaying() {
    await stopSaying()
  },
  canSay,
  playingNow,
  playWays,
  setPlayWays,
  acceptPlay: (choice, explicit) => {
    if (choice && (locked() || twoWayAudio || (audience().quiet && !explicit))) return false
    return acceptPlay(choice)
  },
  writePlay,
  stopPlay,
  besidePlay: (its) => besidePlay(its, itsDisplay().workArea),
  callWays: () => kept().calls,
  iconOf(id) {
    const path = pathOf(id)
    return path ? iconAt(path) : ''
  },
  setCallWays,
  microphone: ourMicrophone,
  putMicrophoneIn,
  takeMicrophoneOut,
  useMicrophone,
  openHearingSwitch,
  ring,
  here,
  look: (how, target) => {
    const its = asks,
      request = lookup
    return look(
      how,
      () =>
        (how !== 'itself' || !audience().quiet) &&
        !locked() &&
        now !== 'away' &&
        asks === its &&
        lookup === request &&
        (!target || target === lastTarget),
    )
  },
  async draw(marks, next, stays) {
    const marksPlaced = await draw(marks, stays, gone),
      top = await keepClear(
        marksPlaced.flatMap(({ box }) => (box ? [{ x: box[0], y: box[1], width: box[2], height: box[3] }] : [])),
        next,
      )
    settle()
    return { isDrawn: marksPlaced.length > 0, ...(top && { top }) }
  },
  wipe,
  async pen(on) {
    if (on) await pen(on, itsDisplay())
    else await wipeGlass()
  },
  async drewRound(path, box) {
    await drewRound(path, box, gone)
    tellOver('round', null)
  },
  pictureWithMarks,
  saveDrawing,
  showDrawing: () => {
    showDrawing()
  },
  lookAnyway: (how) => {
    lookAnyway(how)
  },
  sees: () => kept().sees,
  knownHere: allHere,
  forgetHere(name) {
    forgetHere(name)
    return allHere()
  },
  setSees(change) {
    offers.clear()
    setSees(change)
    return kept().sees
  },
  async addNever() {
    const window = kakiteWindow()
    if (window) await addNever(window)
    return kept().sees
  },
  touch: (on) => {
    isOnKakite = on
    setTouch(on)
  },
  aside: pushAside,
  typing: (on) => {
    typesNow(on)
    setTyping(on)
  },
  letMe: () =>
    letMe(() => {
      tellOver('allowed', null)
      tell(kakiteWindow(), 'types', true)
    }),
  async stopAsking() {
    stopAsking()
    tell(kakiteWindow(), 'types', await canType())
  },
  open: (path) => {
    openWindow(path)
  },
  signThere: async () => (await stepAside(), start('start')),
  openCameraSwitch,
  audience,
  types: canType,
  async setTypes(types) {
    keep({ types })
    if (!types) secure()
    await offers.refresh()
    if (types && !(await canType())) tellOver('letMe', { top: await comeDown() })
  },
  key: keyNow,
  setKey,
  keepKey,
  learnKey: learn,
  freeKeys,
  openBrowser: () => {
    openBrowser()
  },
  stopBrowser,
  takePass,
  openPage: (to) => {
    openPage(to)
  },
  takeApp,
  newKakite,
  startAgain: () => {
    startAgain()
  },
  busy: (is) => {
    isWindowBusy = is
  },
  itsName: () => ITS_NAME,
  doHere,
  // In Kakite's own window there's no document behind it that they meant.
  async keepPlace(job, isNow = false) {
    if (isNow)
      await new Promise((opened) => {
        setTimeout(opened, OPENS_MS)
      })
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
    if (name === 'stopHearing')
      return from.sender === kakiteWindow()?.webContents
        ? pageIs === 'window'
          ? stopHearing('page')
          : undefined
        : stopHearingCall()
    return (answers[name] as (...with_: unknown[]) => unknown)(...with_)
  })
  ipcMain.on('drag', ({ sender, senderFrame }) => {
    if (isOurs(senderFrame?.url ?? '')) dragOurselves(sender)
  })
  hearMac(
    ({
      foreground,
      key,
      learned,
      also,
      click,
      scroll,
      hands,
      sounds,
      mirroring,
      plays,
      heard,
      ear,
      loud,
      piece,
      voice,
    }) => {
      if (foreground) offers.changed()
      if (mirroring) {
        mirrored = mirroring.on
        tellAudience()
      }
      if (key) pressed(key.name as KeyName, key.isDown)
      if (learned) tell(kakiteWindow(), 'pressed', learned.key)
      if (also) alsoOpened(also.app)
      if (click) void clicked()
      // Kakite's own shape is theirs to touch: "Stop" is on it.
      if (hands && !isOnKakite) takeOver()
      // A call first: while there's one, nothing else is heard.
      if (sounds) {
        // An app can be excluded from call signing and still have an audience.
        // Only use the activity already reported by the Mac. Never start listening here.
        const was = twoWayAudio
        twoWayAudio = isInACall(sounds.apps)
        if (was !== twoWayAudio) tellAudience()
        heardSounds(sounds.apps)
        heardPlays(sounds.apps)
      }
      if (plays) tellOver('playing', plays)
      if (voice) tellOver('voiced', voice)
      if (heard) toItsPage(heard.ear, { heard })
      if (ear) toItsPage(ear.ear, { ear })
      if (loud) toItsPage(loud.ear, { loud })
      if (piece) toItsPage(piece.ear, { piece })
      // A long answer of ours can be scrolled too.
      if (scroll) void (isOnKakite ? hearScrolls(true) : wipe())
    },
  )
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
  app.on('browser-window-focus', (_, window) => {
    if (window === kakiteWindow()) tellOver('inKakite', true)
  })
  app.on('browser-window-blur', (_, window) => {
    if (window === kakiteWindow()) tellOver('inKakite', false)
  })
  // Their own microphone comes back first. Asked to close a second time, it stays half open when a signal began it, so then it just ends.
  app.on('before-quit', (quits) => {
    if (!isHoldingMicrophone()) return
    quits.preventDefault()
    void letGoOfCalls().finally(() => app.exit())
  })
  void app.whenReady().then(async () => {
    if (await movesIn()) return
    const { opensQuietly } = hasStarted()
    sharingChosen = kept().sharing === true
    const menu: Parameters<typeof showMenu>[0] = {
      sign: () => void start('start'),
      again: () => void start('again'),
      sharing: sharingChosen,
      setSharing(on) {
        menu.sharing = sharingChosen = on
        tellAudience()
        keep({ sharing: on })
        drawMenu()
      },
    }
    function drawMenu() {
      showMenu(menu)
    }
    // Before everything else: if something further down breaks, the next version can still put it right.
    keepNew(
      {
        isBusy: () => now !== 'away' || callNow() !== null || (isWindowBusy && Boolean(kakiteWindow())),
        isThere: () => isDrawn() || Boolean(kakiteWindow()),
      },
      (version) => {
        tell(kakiteWindow(), 'newKakite', version)
        menu.startAgain = () => startAgain()
        drawMenu()
      },
    )
    makeAppMenu()
    openPages()
    listen()
    const initial = await watchMirroring().catch(() => true)
    // A display change can reach the listener before the first read returns.
    mirrored ??= initial !== false
    await makeOver()
    powerMonitor
      .on('lock-screen', () => {
        screenLocked = true
        power()
      })
      .on('unlock-screen', () => {
        screenLocked = false
        power()
      })
    powerMonitor
      .on('suspend', () => {
        asleep = true
        power()
      })
      .on('resume', () => {
        asleep = false
        power()
      })
    setShown(false)
    drawMenu()
    if (!quiet) await startKeys()
    // Kakite may be open in the middle of something else. Then the shape stays where it is.
    let askedFor: string | undefined
    const callInMenu = (call: Call | null) => {
      const maybe = maybeCall()
      menu.call = call
        ? { name: call.name, sign: () => tellOver('signCall', null) }
        : maybe && {
            name: maybe.name,
            sign: () => {
              askedFor = maybe.id
              itIsACall(maybe)
            },
          }
      drawMenu()
    }
    let callRevision = 0
    await watchCalls(
      async (call) => {
        const revision = ++callRevision
        tellAudience()
        callInMenu(call)
        lookAtPlays()
        const top = call && !isSeen() ? await comeDown() : undefined
        if (revision !== callRevision || (call && locked())) return
        tellOver('call', { call, ways: kept().calls, ...(top && { top }) })
        if (call && call.id === askedFor) tellOver('signCall', null)
        askedFor = undefined
      },
      () => callInMenu(callNow()),
    ).catch((error) => {
      console.error('can’t notice calls:', error)
    })
    watchPlays({
      plays: (now_) => tellOver('plays', now_),
      offers: (app_) => {
        if (audience().quiet) return false
        tellOver('offerPlay', app_)
        return true
      },
      newest: (app_) => {
        menu.play = app_ && { name: app_.name, sign: () => tellOver('signPlay', app_) }
        drawMenu()
      },
    })
    if (!opensQuietly) openWindow()
  })
}
