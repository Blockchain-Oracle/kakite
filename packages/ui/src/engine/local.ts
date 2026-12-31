// A word that this device keeps, where a private window forgets it. For something with parts there's `newRemembers`.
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
    /* It holds until the page closes. */
  }
}
