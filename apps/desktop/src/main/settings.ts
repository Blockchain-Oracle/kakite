// What the person chose, in one small file of the app's own folder.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { FIRST_SETTINGS, type Settings, settings as shape } from '@app/core/mac/contract'

let now: Settings | undefined
const listeners = new Set<(next: Settings, before: Settings) => void>()
const file = () => join(app.getPath('userData'), 'settings.json')

function read(): Settings {
  try {
    const kept: unknown = JSON.parse(readFileSync(file(), 'utf8'))
    // A choice added in a newer version starts at its first value. One that no longer fits starts over by itself.
    const known = Object.entries({ ...FIRST_SETTINGS, ...(kept as object) }).filter(([name, value]) => name in shape.shape && shape.shape[name as keyof Settings].safeParse(value).success)
    return { ...FIRST_SETTINGS, ...Object.fromEntries(known) }
  } catch {
    return FIRST_SETTINGS
  }
}

export const settings = () => (now ??= read())

export function changeSettings(part: Partial<Settings>) {
  const before = settings()
  now = { ...before, ...part }
  // Written beside it first, so a crash never leaves half a file.
  const half = `${file()}.new`
  writeFileSync(half, JSON.stringify(now, null, 2))
  renameSync(half, file())
  for (const listener of listeners) listener(now, before)
  return now
}

export const onSettings = (listener: (next: Settings, before: Settings) => void) => void listeners.add(listener)
