// Whether Kakite's Mac app would work on the computer in front of this page. It's only ever offered where it does (rule 75), and a no counts everywhere.
import { useEffect, useState } from 'react'
import { device } from '../engine/device.ts'
import { lookCloser, whichFrom } from '../engine/which-computer.ts'
import { readLocal, writeLocal } from '../engine/local.ts'

const SAID_NO = 'kakite-hide-download'
/** They closed "Get Kakite" once. Nobody offers it to them again by itself. */
export const noMacApp = () => writeLocal(SAID_NO, 'yes')
export const saidNoToMac = () => readLocal(SAID_NO) === 'yes'

/** `false` until it's known. An Intel Mac and an old one can't open it, so for them it isn't there. */
export function useMacWould() {
  const [would, set] = useState(false)
  useEffect(() => {
    if (device().over) return
    let isGone = false
    void lookCloser(whichFrom(navigator.userAgent)).then((which) => {
      if (!isGone) set(which === 'mac')
    })
    return () => {
      isGone = true
    }
  }, [])
  return would
}

/** What Kakite does with an app nobody can connect. A Mac opens it. A page writes the words, and they paste them. */
export function useNoDoor() {
  const isOffered = useMacWould() && !saidNoToMac()
  return {
    says: device().over
      ? 'Nothing to connect. I look in it when you ask me to, and press Send only after your yes.'
      : isOffered
        ? 'Only works with Kakite on your Mac.'
        : 'I copy it, and you paste it there.',
    isOffered,
  }
}
