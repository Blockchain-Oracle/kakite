import type { BrowserWindow } from 'electron'
import type { Told } from '../contract.ts'

export function tell<Name extends keyof Told>(window: BrowserWindow | undefined, name: Name, what: Told[Name]) {
  if (window && !window.isDestroyed()) window.webContents.send(name, what)
}
