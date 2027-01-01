// A page opens in the browser they're using, because that's the one they're signed in to. The Mac's own choice can be another one.
import { shell } from 'electron'
import { kept } from './kept.ts'
import { browserOf } from './known-here.ts'
import { openThis } from './mac.ts'

/** What it opened in, when the Mac says so. */
export async function openInTheirs(to: string): Promise<Awaited<ReturnType<typeof openThis>> | undefined> {
  const usual = kept().browser,
    known = browserOf(to),
    open = (browser?: string) => openThis(to, { browser, usual }).catch(() => undefined),
    there = known ? await open(known) : undefined,
    its = there?.opened ? there : await open()
  if (its?.opened) return its
  await shell.openExternal(to)
  return undefined
}
