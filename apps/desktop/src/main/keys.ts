// The keys that work over every app: two of ours, one for each way to write that has one, and Esc while something is running.
import { globalShortcut } from 'electron'
import type { KeyAnswer, KeyPress, Settings } from '@app/core/mac/contract'
import { systemKeys } from './mac'
import { followScreen, panelMode, panelWindow, showPanel } from './panel'
import { changeSettings, settings } from './settings'
import { nowIn } from './place'
import { tell } from './tell'

export async function press(key: KeyPress['key'], { about, way, isFilm }: Pick<KeyPress, 'about' | 'way' | 'isFilm'> = {}) {
  showPanel()
  await followScreen()
  // Where the words will go is settled now, before the panel is looked at.
  const target = panelMode() === 'resting' && key !== 'escape' ? await nowIn() : undefined
  tell('key', { key, target, about, way, isFilm }, panelWindow())
}

export function listenForKeys() {
  globalShortcut.unregisterAll()
  const { signKey, actKey, wayKeys } = settings()
  globalShortcut.register(signKey, () => void press('sign'))
  globalShortcut.register(actKey, () => void press('act'))
  for (const [way, keys] of Object.entries(wayKeys)) globalShortcut.register(keys, () => void press('sign', { way }))
}

/** Only while something runs. The app in front never gets this press. */
export function listenForEscape(isOn: boolean) {
  if (isOn && !globalShortcut.isRegistered('Escape')) globalShortcut.register('Escape', () => void press('escape'))
  if (!isOn && globalShortcut.isRegistered('Escape')) globalShortcut.unregister('Escape')
}

export const holdKeys = (isOn: boolean) => globalShortcut.setSuspended(isOn)

const HELD: Record<string, number> = { Command: 256, Shift: 512, Alt: 2048, Control: 4096 }
/** The few keys macOS keeps for itself that someone might pick here. */
const CODES: Record<string, number> = { Space: 49, Escape: 53, Tab: 48, F1: 122, F2: 120, F3: 99, F4: 118, F5: 96, F6: 97, F7: 98, F8: 100, F9: 101, F10: 109, F11: 103, F12: 111 }

/** macOS says yes to a key it already uses and then keeps it, so we look first. Another app's can't be seen. */
async function isTheMacs(keys: string) {
  const parts = keys.split('+')
  const code = CODES[parts.at(-1) ?? '']
  if (code === undefined) return false
  const modifiers = parts.slice(0, -1).reduce((sum, part) => sum + (HELD[part] ?? 0), 0)
  return (await systemKeys().catch(() => [])).some((key) => key.code === code && key.modifiers === modifiers)
}

/** Someone who picks a key that can't be had still has the one that worked. */
async function useKeys(keys: string, others: readonly string[], next: Partial<Settings>): Promise<KeyAnswer> {
  if (others.includes(keys)) return 'same'
  if (await isTheMacs(keys)) return 'taken'
  const { signKey, actKey, wayKeys } = settings()
  // Nothing new can be registered while the old ones are held back.
  holdKeys(false)
  changeSettings(next)
  listenForKeys()
  if (globalShortcut.isRegistered(keys)) return 'changed'
  changeSettings({ signKey, actKey, wayKeys })
  listenForKeys()
  holdKeys(true)
  return 'taken'
}

export function changeKey(which: 'signKey' | 'actKey', keys: string) {
  const { signKey, actKey, wayKeys } = settings()
  return useKeys(keys, [which === 'signKey' ? actKey : signKey, ...Object.values(wayKeys)], { [which]: keys })
}

export async function changeWayKey(way: string, keys: string | null): Promise<KeyAnswer> {
  const { signKey, actKey, wayKeys } = settings()
  const { [way]: _was, ...others } = wayKeys
  if (keys) return useKeys(keys, [signKey, actKey, ...Object.values(others)], { wayKeys: { ...others, [way]: keys } })
  changeSettings({ wayKeys: others })
  listenForKeys()
  return 'changed'
}
