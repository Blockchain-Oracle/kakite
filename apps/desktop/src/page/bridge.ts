import { COMPUTER, type OnComputer } from '@kakite/core/deeds/computer'
import { Cannot } from '@kakite/core/deeds/deed'
import { isInAWindow, type DoesHere } from '@kakite/core/deeds/index'
import { type Device } from '@kakite/core/device/device'
import type { Presses } from '@kakite/core/deeds/pressing'
import type { FindsFiles } from '@kakite/core/files/found'
import { suspendCameras } from '@kakite/core/signing/camera'
import { setAudience } from '@kakite/ui/look/audience'
import type { Kakite } from '../contract.ts'

declare global {
  interface Window {
    mac: Kakite
  }
}

export const mac = window.mac
mac.hear('power', suspendCameras)
// A newly opened window doesn't show a frame before it knows. A change
// delivered during startup wins over a stale reply to the initial request.
setAudience({ sharing: true, quiet: true })
let heardAudience = false
mac.hear('audience', (next) => {
  heardAudience = true
  setAudience(next)
})
void mac
  .ask('audience')
  .then((next) => {
    if (!heardAudience) setAudience(next)
  })
  .catch(() => {})

/** All of them happen in the main program. Why one couldn't comes back in words. */
const does = Object.fromEntries(
  (Object.keys(COMPUTER) as OnComputer[])
    .filter((name) => !isInAWindow(name))
    .map((name) => [
      name,
      async (what: Record<string, unknown>, job: string) => {
        const how = await mac.ask('doHere', name, what, job)
        if ('cannot' in how) throw new Cannot(how.cannot)
        return how.did
      },
    ]),
) as DoesHere

const using = <Name extends keyof Presses>(name: Name, ...with_: Parameters<Presses[Name]>) =>
  mac.ask('presses', name, with_) as ReturnType<Presses[Name]>
const finds = <Name extends keyof FindsFiles>(name: Name, ...with_: Parameters<FindsFiles[Name]>) =>
  mac.ask('finds', name, with_) as ReturnType<FindsFiles[Name]>

/** What this Mac can do for the pages everybody shares. */
export const thisMac: Device = {
  app: 'mac',
  key: {
    now: () => mac.ask('key'),
    hear: (changed) => mac.hear('key', changed),
    learn(pressed) {
      void mac.ask('learnKey', true)
      const stop = mac.hear('pressed', pressed)
      return () => {
        stop()
        void mac.ask('learnKey', false)
      }
    },
    set: (key) => mac.ask('setKey', key),
    free: () => mac.ask('freeKeys'),
    keep: () => mac.ask('keepKey'),
  },
  types: {
    now: () => mac.ask('types'),
    set: (on) => mac.ask('setTypes', on),
    hear: (changed) => mac.hear('types', changed),
  },
  sees: { now: () => mac.ask('sees'), set: (change) => mac.ask('setSees', change), add: () => mac.ask('addNever') },
  knows: { now: () => mac.ask('knownHere'), forget: (name) => mac.ask('forgetHere', name) },
  throughBrowser: {
    open: () => mac.ask('openBrowser'),
    stop: () => mac.ask('stopBrowser'),
    hear: (back) => mac.hear('cameBack', back),
    take: () => mac.ask('takePass'),
  },
  connects: {
    open: (to) => mac.ask('openPage', to),
    hear: (back) => mac.hear('appBack', back),
    take: () => mac.ask('takeApp'),
  },
  keepsNew: {
    waiting: () => mac.ask('newKakite'),
    hear: (is) => mac.hear('newKakite', is),
    startAgain: () => mac.ask('startAgain'),
    news: () => mac.ask('whatsNew'),
    knows: () => mac.ask('knowsWhatsNew'),
  },
  does: { id: () => mac.ask('itsName'), with: does, keepPlace: (job, now) => mac.ask('keepPlace', job, now) },
  files: {
    open: (file) => mac.ask('openFile', file),
    isAt: (id, found) => mac.ask('fileIsAt', id, found),
    print: (file) => mac.ask('printFile', file),
    share: (file) => mac.ask('shareFile', file),
    looks: (file) => mac.ask('looksOfFile', file),
    now: (id) => mac.ask('fileNow', id),
    isTheirs: (id, isIt) => mac.ask('fileIsTheirs', id, isIt),
    theirs: (id) => mac.ask('theirFile', id),
    became: (id, its) => mac.ask('fileBecame', id, its),
  },
  finds: {
    may: () => finds('may'),
    look: (of) => finds('look', of),
    looks: (id) => finds('looks', id),
    open: (id) => finds('open', id),
    show: (id) => finds('show', id),
    allow: () => void finds('allow'),
  },
  presses: {
    begin: (app) => using('begin', app),
    look: (run, menus) => using('look', run, menus),
    whole: (run, spot) => using('whole', run, spot),
    act: (run, step) => using('act', run, step),
    light: (run, pieces) => using('light', run, pieces),
    yours: (run, pieces) => using('yours', run, pieces),
    left: () => using('left'),
    hold: (run, ready) => using('hold', run, ready),
    end: (run, isLit) => using('end', run, isLit),
    press: (id, words) => using('press', id, words),
    how: (id) => using('how', id),
    leaves: (id, how) => using('leaves', id, how),
    forget: (id) => using('forget', id),
    isHere: () => void mac.ask('isHere'),
  },
  iconOf: (app) => mac.ask('iconOf', app),
  stopWriting: () => mac.ask('stopWriting'),
  putInBox: (words) => mac.ask('putInBox', words),
  share: (words) => mac.ask('share', words),
  busy: (is) => void mac.ask('busy', is),
  savePicture: (picture) => mac.ask('saveDrawing', picture),
  openCameraSwitch: () => void mac.ask('openCameraSwitch'),
  openMicSwitch: () => void mac.ask('openMicSwitch'),
  takesKeys: (is) => void mac.ask('typing', is),
  signThere: () => void mac.ask('signThere'),
  hearSign: (sign) => mac.hear('sign', sign),
  ear: {
    open: () => void mac.ask('hearPage'),
    close: () => void mac.ask('stopHearingPage'),
    hear: (news) => mac.hear('pageHeard', news),
    feed: (rate, sound) => void mac.ask('feed', rate, sound),
  },
  // The notch is its own page. It says so itself, and everybody else is Kakite's window.
  over: { isHere: false },
  hearsName: {
    open: () => void mac.ask('hearHome'),
    close: () => void mac.ask('stopHearingHome'),
    hear: (news) => mac.hear('homeHeard', news),
    feed: (rate, sound) => void mac.ask('feed', rate, sound),
  },
  plays: { ways: () => mac.ask('playWays'), setWays: (change) => mac.ask('setPlayWays', change) },
  calls: {
    ways: () => mac.ask('callWays'),
    setWays: (change) => mac.ask('setCallWays', change),
    microphone: () => mac.ask('microphone'),
    putIn: () => mac.ask('putMicrophoneIn'),
    takeOut: () => mac.ask('takeMicrophoneOut'),
    now: (changed) => mac.hear('call', changed),
    wanted: (is) => mac.hear('signCall', is),
    ear: {
      open: () => void mac.ask('hearCall'),
      close: () => void mac.ask('stopHearing'),
      hear: (news) => mac.hear('heard', news),
    },
    voice: {
      say: (what) => void mac.ask('say', what),
      stop: () => void mac.ask('stopSaying'),
      hear: (news) => mac.hear('voiced', news),
    },
    uses: (is) => mac.ask('useMicrophone', is),
    openSwitch: () => void mac.ask('openHearingSwitch'),
    beside: () => mac.ask('besideCall'),
    makesRoom: (is) => mac.ask('makesRoom', is),
    isMuted: () => mac.ask('isMuted'),
    unmute: () => mac.ask('unmutes'),
  },
}
