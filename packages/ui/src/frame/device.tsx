'use client'

import { createContext, type ReactNode, use } from 'react'
import type { Ending } from '@app/core/connected/contract'
import type { Dated } from '@app/core/doing/calendar'
import type { FillResult, FormAnswer, LettersNow, RanShortcut, TurnedOn } from '@app/core/mac/contract'
import type { Days } from '@app/core/memory/days'
import type { Planned } from '@app/core/waiting/contract'
import type { App } from '@app/core/waiting/contract'

export type Added = {
  how: 'added' | 'notAllowed' | 'failed'
  /** Takes it out again, where that can be done. */
  undo?: () => Promise<boolean>
  /** Shows it where it is now. */
  open?: () => void
}

/** What the thing in front of you can do by itself. A web page can copy; the Mac app can also put it in your calendar. */
export type Device = {
  /** Our server's address. Empty when the page came from it. */
  base?: string
  copy: (text: string) => Promise<void>
  paste: () => Promise<string>
  /** Puts a file where this device keeps files. False when they changed their mind. */
  saveFile: (file: File) => Promise<boolean>
  /** What can be done with the file they saved last, where a page can't. */
  saved?: { showName: string; show: () => void; shareName: string; share: () => void }
  /** A film to send, where the app can hand it on itself. `hold` comes first, so it's a real file by the time they pick it up. */
  films?: { hold: (file: File, still: Blob) => Promise<void>; share: () => void; drag: () => void }
  /** Straight into Reminders or Calendar. Without it, they get a file. */
  addDated?: (task: Dated & { day: string }) => Promise<Added>
  /** Puts each answer in its own box, in the form they're in. */
  fillForm?: (answers: FormAnswer[]) => Promise<FillResult>
  /** Runs a shortcut they made themselves and ticked, by its name. */
  shortcuts?: { run: (name: string, input: string | null) => Promise<RanShortcut>; show: (name: string) => void }
  /** Their own mail and calendar, where the device has them. Each is off until they turn it on. */
  apps?: {
    isOn: Readonly<Record<App, boolean>>
    turnOn: (app: App) => Promise<TurnedOn>
    /** True when they've just asked, and not only once a day. */
    letters: (isAsked: boolean) => Promise<LettersNow>
    planned: (days: Days) => Promise<readonly Planned[] | null>
    /** Opens the answer window, and the panel to sign in. */
    answer: (letter: string) => Promise<boolean>
    open: (letter: string) => Promise<boolean>
    openMail: () => void
  }
  /** Signing in to an app happens in their browser, and it says here how that ended. A page opens a window of its own. */
  connects?: { open: (address: string) => void; hear: (listener: (how: Ending) => void) => () => void }
  /** The key that runs the task on the card, shown on its button. */
  actKey?: string
  /** The picture of an app on this Mac, as base64. */
  iconOf?: (bundleId: string) => Promise<string | null>
  /** Opens the settings where a refused permission can be given. */
  openPane?: (pane: 'reminders' | 'calendar' | 'mail') => void
}

const ADDRESS_KEPT_MS = 60_000
export const downloadFile = async (file: File) => {
  const url = URL.createObjectURL(file)
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
  // A big film is still being read from it after the press.
  setTimeout(() => URL.revokeObjectURL(url), ADDRESS_KEPT_MS)
  return true
}

/** A web page. */
export const page: Device = {
  copy: (text) => navigator.clipboard.writeText(text),
  paste: () => navigator.clipboard.readText(),
  saveFile: downloadFile,
}

const DeviceNow = createContext<Device>(page)
export const DeviceProvider = ({ device, children }: { device: Device; children: ReactNode }) => <DeviceNow value={device}>{children}</DeviceNow>
export const useDevice = () => use(DeviceNow)
