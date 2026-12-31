// The Mac app. It waits for your key, and does nothing until then.
import { app, powerMonitor } from 'electron'
import type { Call } from '../contract.ts'
import { listen } from './answers.ts'
import { callNow, isHoldingMicrophone, itIsACall, letGoOfCalls, maybeCall, watchCalls } from './calls.ts'
import { keep, kept } from './kept.ts'
import { startKeys } from './key.ts'
import { isDrawn } from './look.ts'
import { watchMirroring } from './mac.ts'
import { makeAppMenu, showMenu } from './menu.ts'
import { hasStarted, keepNew, movesIn, startAgain } from './new.ts'
import { audience, isSeen, its, locked } from './now.ts'
import { comeDown, makeOver, setShown, tellOver } from './over.ts'
import { nameScheme, openPages } from './pages.ts'
import { lookAtPlays, watchPlays } from './plays.ts'
import { start } from './start.ts'
import { power, tellAudience } from './stops.ts'
import { tell } from './tell.ts'
import { hearBrowser } from './through-browser.ts'
import { kakiteWindow, openWindow, quiet } from './window.ts'

nameScheme()
if (quiet) app.setActivationPolicy('accessory')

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
    its.sharingChosen = kept().sharing === true
    const menu: Parameters<typeof showMenu>[0] = {
      sign: () => void start('start'),
      again: () => void start('again'),
      sharing: its.sharingChosen,
      setSharing(on) {
        menu.sharing = its.sharingChosen = on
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
        isBusy: () => its.now !== 'away' || callNow() !== null || (its.isWindowBusy && Boolean(kakiteWindow())),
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
    its.mirrored ??= initial !== false
    await makeOver()
    powerMonitor
      .on('lock-screen', () => {
        its.screenLocked = true
        power()
      })
      .on('unlock-screen', () => {
        its.screenLocked = false
        power()
      })
    powerMonitor
      .on('suspend', () => {
        its.asleep = true
        power()
      })
      .on('resume', () => {
        its.asleep = false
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
