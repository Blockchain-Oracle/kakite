import { useSyncExternalStore } from 'react'

export function readLocal(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export function writeLocal(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* Private windows can forget this visit. */
  }
}

export const suggestions = 'kakite-suggestions'
// App hints don't read a window. Screen contents need a separate Mac grant.
const changed = new Set<() => void>()
let choice: boolean | undefined
const listen = (tell: () => void) => {
  const other = (event: StorageEvent) => {
    if (event.key === null || event.key === suggestions) {
      choice = undefined
      tell()
    }
  }
  changed.add(tell)
  addEventListener('storage', other)
  return () => {
    changed.delete(tell)
    removeEventListener('storage', other)
  }
}
export const suggestionsAllowed = () => choice ?? readLocal(suggestions) !== 'no'
export function offerThings(on: boolean) {
  const value = on ? 'yes' : 'no'
  writeLocal(suggestions, value)
  choice = readLocal(suggestions) === value ? undefined : on
  changed.forEach((tell) => tell())
}
const explicitlyAllowed = () => choice ?? readLocal(suggestions) === 'yes'
export const usePassiveSuggestions = () => useSyncExternalStore(listen, explicitlyAllowed, () => false)
export const useSuggestions = () => useSyncExternalStore(listen, suggestionsAllowed, () => false)
