// What our pages may ask the Mac, and what the Mac tells them by itself. Each only passes it on.
import type { MacHeard } from '@kakite/core/hearing/mac'
import { ipcMain, ShareMenu } from 'electron'
import type { Asked } from '../contract.ts'
import {
  acceptPlay,
  besidePlay,
  hearCall,
  isPlayHeard,
  openHearingSwitch,
  playingNow,
  stopHearingCall,
  stopPlay,
  writePlay,
} from './acts/listens.ts'
import { ourMicrophone, putMicrophoneIn, takeMicrophoneOut, useMicrophone } from './acts/microphone.ts'
import { doHere, ITS_NAME } from './does.ts'
import { factsNow } from './facts.ts'
import {
  fileBecame,
  fileIsAt,
  fileIsTheirs,
  fileNow,
  looksOfFile,
  openFile,
  printFile,
  shareFile,
  theirFile,
} from './files.ts'
import { finds } from './find.ts'
import { pen, wipe as wipeGlass } from './glass.ts'
import { mark, scrolled, signs } from './held.ts'
import { keep, kept } from './kept.ts'
import { alsoOpened, freeKeys, keepKey, keyNow, learn, setKey, type KeyName } from './key.ts'
import { allHere, forgetHere } from './known-here.ts'
import {
  draw,
  drewRound,
  look,
  lookAnyway,
  pictureWithMarks,
  saveDrawing,
  showDrawing,
  stopLooking,
  typesNow,
  wipe,
} from './look.ts'
import {
  checkInsertion,
  copyWords,
  feed,
  forgetAll,
  hear,
  hearClicks,
  hearMac,
  hearScrolls,
  keepPlace,
  otherBox,
  putWords,
  releaseTargets,
  say,
  stopHearing,
  stopSaying,
  type WhichEar,
} from './mac.ts'
import { besideCall, isMuted, makesRoom, unmutes } from './acts/in-app.ts'
import { addNever, never, setSees } from './never.ts'
import { knowsWhatsNew, newKakite, startAgain, whatsNew } from './new.ts'
import { audience, isSeen, its, locked } from './now.ts'
import {
  comeDown,
  itsDisplay,
  keepClear,
  pushAside,
  ring,
  setShown,
  setTouch,
  setTyping,
  stand,
  tellOver,
} from './over.ts'
import { appNamed, connection, iconAt, isOurs } from './pages.ts'
import { dragOurselves, letMe, openCameraSwitch, openMicSwitch, stopAsking } from './permission.ts'
import { cancelChoice, canType, clicked, isChoosing, nothingPlaced, putInBox, revises } from './placing.ts'
import { isHere, presses, takeOver } from './pressing.ts'
import { forgetSounds, heardSounds, isInACall, pathOf, playWays, setCallWays, setPlayWays } from './signals/sounds.ts'
import { here, offers, pressed, start, startInKakite } from './start.ts'
import { gone, passwordLeft, secure, settle, tellAudience, watch } from './stops.ts'
import { tell } from './tell.ts'
import { openBrowser, openPage, stopBrowser, takeApp, takePass } from './through-browser.ts'
import { kakiteWindow, openWindow, stepAside } from './window.ts'

/** What was opened needs a moment to put its cursor somewhere. */
const OPENS_MS = 900

const answers: {
  [Name in keyof Asked]: (
    ...with_: Parameters<Asked[Name]>
  ) => ReturnType<Asked[Name]> | Promise<ReturnType<Asked[Name]>>
} = {
  facts: factsNow,
  otherBox: (id, target) => !locked() && kept().types && otherBox(id, target, never()),
  receipt: (id) => (locked() || !kept().types ? null : checkInsertion(id, never())),
  reviseInsertion: revises,
  async put(words, goes, old, target, insertion) {
    if (locked() || (target && its.now !== 'signing' && !its.needsBox)) return 'cancelled'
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
  putInBox,
  share: (words) =>
    new Promise((closed) => {
      const window = kakiteWindow()
      new ShareMenu({ texts: [words] }).popup({ ...(window && { browserWindow: window }), callback: () => closed() })
    }),
  suggestions: (kinds) => offers.enable(kinds),
  offerVisible: (id, kind, isVisible) => offers.show(id, kind, isVisible),
  question(is) {
    its.hasQuestion = is
    settle()
  },
  acceptOffer: (id) => offers.accept(id),
  async forget() {
    secure()
    await forgetAll()
    await offers.enable([])
    forgetSounds()
    acceptPlay(null)
    forgetHere()
  },
  async copy(words) {
    if (!locked()) await copyWords(words)
  },
  async waitForClick(on, box = false) {
    ++its.clickId
    its.needsBox = on && box
    await hearClicks(on || isChoosing(), kept().types && (its.needsBox || isChoosing()))
  },
  now(is, escape = is !== 'away') {
    const changed = its.now !== is
    if (changed && its.now === 'signing') void releaseTargets()
    its.now = is
    if (is !== 'there') nothingPlaced('in')
    if (changed && is !== 'away') offers.makesRoom()
    its.needsEscape = escape
    if (changed) {
      if (is === 'signing') isHere()
      watch(is === 'signing')
      setShown(isSeen())
      if (is === 'away') stopLooking()
    }
    settle()
  },
  fromLine: (peek) => start('start', peek),
  signInKakite: () => startInKakite(),
  restAt: () => comeDown(),
  windowCamera(active) {
    its.windowCamera = active
    if (active && its.now === 'signing') tellOver('done', null)
  },
  beside(is) {
    its.isBeside = is
    setShown(isSeen())
  },
  stand(is, inCall) {
    its.isStanding = is
    its.holdsForSigner = is && !inCall
    const top = stand(is ? (inCall ? 'call' : 'mine') : undefined)
    setShown(isSeen())
    settle()
    return top
  },
  async calling(is) {
    const top = is && !isSeen() ? await comeDown() : null
    its.isCalling = is
    setShown(isSeen())
    return top
  },
  hearCall: () => {
    void hearCall((news) => tellOver('heard', news))
  },
  async hearPage() {
    its.pageIs = 'talk'
    await hear({ ear: 'page' })
  },
  async hearHome() {
    its.pageIs = 'home'
    await hear({ ear: 'page' })
  },
  async stopHearingHome() {
    if (its.pageIs === 'home') await stopHearing('page')
  },
  async feed(rate, sound) {
    await feed(rate, sound)
  },
  besideCall,
  makesRoom,
  isMuted,
  unmutes,
  async stopHearingPage() {
    if (its.pageIs === 'talk') await stopHearing('page')
  },
  stopHearing: stopHearingCall,
  async say(what) {
    await say(what)
  },
  async stopSaying() {
    await stopSaying()
  },
  playingNow,
  playWays,
  setPlayWays,
  acceptPlay: (choice, explicit) => {
    if (choice && (locked() || its.twoWayAudio || (audience().quiet && !explicit))) return false
    return acceptPlay(choice)
  },
  writePlay,
  stopPlay,
  besidePlay: (play) => besidePlay(play, itsDisplay().workArea),
  callWays: () => kept().calls,
  iconOf(id) {
    const path = pathOf(id) ?? appNamed(id)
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
  passwordLeft,
  look: (how, target) => {
    const mine = its.asks,
      request = its.lookup
    return look(
      how,
      () =>
        (how !== 'itself' || !audience().quiet) &&
        !locked() &&
        its.now !== 'away' &&
        its.asks === mine &&
        its.lookup === request &&
        (!target || target === its.lastTarget),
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
  wipe: () => wipe(),
  mark,
  async signs(what, part) {
    const there = await signs(what, part),
      { x, y } = itsDisplay().bounds
    return there && { ...there, box: [there.box[0] - x, there.box[1] - y, there.box[2], there.box[3]] }
  },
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
    setSees(change)
    void offers.refresh()
    return kept().sees
  },
  async addNever() {
    const window = kakiteWindow()
    if (window) await addNever(window)
    return kept().sees
  },
  touch: (on) => {
    its.isOnKakite = on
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
  openMicSwitch,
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
    its.isWindowBusy = is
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
  fileIsAt,
  finds: (name, with_) => (finds[name] as (...with_: unknown[]) => unknown)(...with_),
  printFile,
  shareFile,
  fileNow,
  fileIsTheirs,
  looksOfFile,
  theirFile,
  fileBecame,
  presses: (name, with_) => (presses[name] as (...with_: unknown[]) => unknown)(...with_),
  isHere,
  whatsNew,
  knowsWhatsNew,
}

const toItsPage = (from: WhichEar, news: MacHeard) => {
  if (from === 'app') return tellOver(isPlayHeard() ? 'playHeard' : 'heard', news)
  if (its.pageIs !== 'home') return tellOver('pageHeard', news)
  tellOver('homeHeard', news)
  // Whether it can hear their name at all is asked where they switch it on, and that's the window.
  if ('ear' in news) tell(kakiteWindow(), 'homeHeard', news)
}

export function listen() {
  ipcMain.handle('ask', (from, name: keyof Asked, ...with_: unknown[]) => {
    if (!isOurs(from.senderFrame?.url ?? '') || !Object.hasOwn(answers, name)) throw new Error('not for you')
    return (answers[name] as (...with_: unknown[]) => unknown)(...with_)
  })
  ipcMain.on('drag', ({ sender, senderFrame }) => {
    if (isOurs(senderFrame?.url ?? '')) dragOurselves(sender)
  })
  hearMac(
    ({
      foreground,
      marked,
      key,
      learned,
      also,
      click,
      scroll,
      hands,
      typing,
      typed,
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
      if (marked) offers.marked()
      if (typing) offers.typing()
      if (typed) offers.typed(typed)
      if (mirroring) {
        its.mirrored = mirroring.on
        tellAudience()
      }
      if (key) pressed(key.name as KeyName, key.isDown)
      if (learned) tell(kakiteWindow(), 'pressed', learned.key)
      if (also) alsoOpened(also.app)
      if (click) void clicked()
      // Kakite's own shape is theirs to touch: "Stop" is on it.
      if (hands && !its.isOnKakite) takeOver()
      if (sounds) {
        heardSounds(sounds.apps)
        // Somebody may be listening from the first moment, also in an app where Kakite never signs.
        const was = its.twoWayAudio
        its.twoWayAudio = isInACall()
        if (was !== its.twoWayAudio) tellAudience()
      }
      if (plays) tellOver('playing', plays)
      if (voice) tellOver('voiced', voice)
      if (heard) toItsPage(heard.ear, { heard })
      if (ear) toItsPage(ear.ear, { ear })
      if (loud) toItsPage(loud.ear, { loud })
      if (piece) toItsPage(piece.ear, { piece })
      if (scroll) {
        // A long answer of ours can be scrolled too.
        if (its.isOnKakite) void hearScrolls(true)
        else {
          void wipe('moved')
          scrolled()
        }
      }
    },
  )
}
