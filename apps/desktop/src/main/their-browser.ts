// A page opens in the browser they're using, because that's the one they're signed in to. The Mac's own choice can be another one.
import { shell } from 'electron'
import { kept } from './kept.ts'
import { browserOf } from './known-here.ts'
import { openThis } from './mac.ts'

export async function openInTheirs(to: string): Promise<void> {
  const usual = kept().browser,
    known = browserOf(to),
    open = (browser?: string) => openThis(to, { browser, usual }).catch(() => undefined)
  if (!(known && (await open(known))?.opened) && !(await open())?.opened) await shell.openExternal(to)
}
