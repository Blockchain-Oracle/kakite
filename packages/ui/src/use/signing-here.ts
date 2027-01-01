// What you sign on a page of Kakite's, and what it's for. In a browser the camera is on that page. On the Mac it's the one at the notch, and the page only says who takes the words.
import { useEffect, useEffectEvent, useState } from 'react'
import { device } from '../engine/device.ts'
import type { newInWindow } from '../engine/in-window.ts'
import { deskPage, isSecret } from './desk-camera.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

type Takes = Parameters<ReturnType<typeof newInWindow>['takes']>[0]
/** For nothing in particular. */
const ANYTHING = {},
  /** What's signed is thrown away. */ NOWHERE: ReturnType<Takes['pin']> = {
    ready: Promise.resolve(false),
    deliver: () => false,
  }

export function useSigningHere<For extends { /** The camera only waits for hands. */ isQuiet?: boolean }>(
  path: string,
  isTalking: boolean,
) {
  const { inWindow } = useEngine(),
    atNotch = useStore(inWindow.camera),
    { signsAtNotch } = device(),
    isAtNotch = Boolean(signsAtNotch) && deskPage(path) && !isTalking,
    isOnThere = isAtNotch && Boolean(atNotch),
    [what, setWhat] = useState<Partial<For>>(),
    goesOff = useEffectEvent(() => setWhat(undefined))
  // The next time it's for something new.
  useEffect(() => (isOnThere ? () => goesOff() : undefined), [isOnThere])
  const signing: Partial<For> | undefined = isAtNotch
    ? isOnThere
      ? (what ?? ANYTHING)
      : undefined
    : what?.isQuiet
      ? undefined
      : what
  return {
    isAtNotch,
    isBusyThere: isOnThere && Boolean(atNotch?.isBusy),
    /** The one that's seen on this page. */ camera: isAtNotch ? undefined : what,
    signing,
    /** On, for this. Or off. */
    setSigning(next: Partial<For> | undefined) {
      setWhat(next)
      if (!isAtNotch || Boolean(next) === Boolean(inWindow.camera.now())) return
      if (next) signsAtNotch?.()
      else inWindow.camera.now()?.close()
    },
    /** It stays as it is, on or off, and only what it's for is another thing. */ setWhat,
  }
}

/** What's signed at the notch while this page is in front comes here. */
export function useTakesFromNotch(isAtNotch: boolean, its: Takes) {
  const { inWindow } = useEngine(),
    pin = useEffectEvent(() => (isSecret(document.activeElement) ? NOWHERE : its.pin())),
    hands = useEffectEvent(() => its.hands?.()),
    type = useEffectEvent(() => its.type())
  useEffect(() => {
    if (!isAtNotch) return
    const leaves = inWindow.takes({ pin: () => pin(), hands: () => hands(), type: () => type() })
    // The engine goes on when this window closes.
    window.addEventListener('pagehide', leaves)
    return () => {
      window.removeEventListener('pagehide', leaves)
      leaves()
    }
  }, [inWindow, isAtNotch])
}
