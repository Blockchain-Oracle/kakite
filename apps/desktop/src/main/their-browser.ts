// A page opens in the browser they're using, because that's the one they're signed in to. The Mac's own choice can be another one.
import { shell } from 'electron'
import { kept } from './kept.ts'
import { openThis } from './mac.ts'

export async function openInTheirs(to: string): Promise<void> {
  const it = await openThis(to, { usual: kept().browser }).catch(() => undefined)
  if (!it?.opened) await shell.openExternal(to)
}
