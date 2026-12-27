import { BrowserWindow } from 'electron'
import type { News } from '@app/core/mac/contract'

/** Tells one of our windows something, or all of them. */
export function tell<Name extends keyof News>(name: Name, news: News[Name], only?: BrowserWindow) {
  for (const window of only ? [only] : BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.webContents.send('news', name, news)
}
