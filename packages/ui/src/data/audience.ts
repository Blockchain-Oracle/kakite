import { useSyncExternalStore } from 'react'

// The Mac window and the panel each have their own renderer. Web pages stay
// private to their owner unless their host supplies a sharing signal.
const alone = { sharing: false, quiet: false }
let current = alone
const listeners = new Set<() => void>()
export const whenAudienceChanges = (changed: () => void) => {
  listeners.add(changed)
  return () => {
    listeners.delete(changed)
  }
}
export const audienceNow = () => current
export const useAudience = () => useSyncExternalStore(whenAudienceChanges, audienceNow, () => alone)
export function setAudience(next: typeof alone) {
  // Mask an already mounted picture before React swaps in the movement line.
  document.documentElement.toggleAttribute('data-sharing', next.sharing)
  if (current.sharing === next.sharing && current.quiet === next.quiet) return
  current = next
  listeners.forEach((changed) => changed())
}
