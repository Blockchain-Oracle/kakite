// Which Kakite this is, and what it can do where it runs. Screens ask what's possible here, never what kind of computer it is.
import type { FaultCode } from './faults.ts'

export type App = 'web' | 'mac' | 'windows' | 'iphone' | 'android'

/** Goes up when what's sent to our server changes shape. An app on somebody's computer can be months old, and the server still answers it. */
export const SPEAKS = 1
export const OLDEST_UNDERSTOOD = 1
/** Every request says it, like "mac 1". */
export const FROM = 'kakite-from'
export const fromApp = (app: App) => `${app} ${SPEAKS}`
/** Nothing at all is fine: that's a person with a browser, looking at one address. */
export function isUnderstood(from: string | null): boolean {
  const speaks = from?.match(/^[a-z]+ (\d+)$/)?.[1]
  return from === null || (speaks !== undefined && Number(speaks) >= OLDEST_UNDERSTOOD)
}
export const TOO_OLD: FaultCode = 'not-understood'

/** A key with what's held with it. The numbers are the Mac's own. */
export type Key = { code: number; with: number }
/** `says` is what's written on each of them. */
export type NamedKey = Key & { says: string[] }
export type KeyNow = NamedKey & {
  /** Another app opened with it, too, more than once. */
  also?: string | undefined
}
export type Pressed = NamedKey & { /** Something uses it already. */ isTaken: boolean }

/** What a device brings along. What isn't here, it can't do, and the screen leaves it out or says so. */
export type Device = {
  app: App
  /** A key that starts Kakite in any app. */
  key?: {
    now: () => Promise<KeyNow>
    hear: (changed: (key: KeyNow) => void) => () => void
    /** Until it's stopped, whatever they press is told here and does nothing else. */
    learn: (pressed: (key: Pressed) => void) => () => void
    set: (key: Key) => Promise<void>
    free: () => Promise<NamedKey[]>
    /** They know, and want to keep it. */
    keep: () => Promise<void>
  }
  /** Writing in other apps, once they've let it. */
  types?: { now: () => Promise<boolean>; set: (on: boolean) => Promise<void>; hear: (changed: (on: boolean) => void) => () => void }
  /** The key was pressed while they were in here. */
  hearSign?: (sign: () => void) => () => void
  /** Where the camera is switched on for Kakite, when that isn't beside an address. */
  openCameraSwitch?: () => void
}
