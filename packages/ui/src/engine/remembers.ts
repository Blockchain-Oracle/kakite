// What this device remembers by itself, with no account and no server: which camera, how big the signer stands. Every window and every open tab says the same.
import { newState } from '@kakite/core/store'
import type { Engine } from './engine.ts'

/** `usual` until somebody changes it. In a private window it holds until the page closes. */
export function newRemembers<T extends object>(engine: Engine, name: string, usual: T) {
  const saved = (): T => {
    try {
      return { ...usual, ...JSON.parse(localStorage.getItem(name) ?? '{}') }
    } catch {
      return usual
    }
  }
  const store = newState(usual)
  store.set(saved())
  // Changed in another tab, or taken away there.
  const elsewhere = ({ key }: StorageEvent) => {
    if (key === name || key === null) store.set(saved())
  }
  engine.whileOn(() => {
    addEventListener('storage', elsewhere)
    return () => removeEventListener('storage', elsewhere)
  })
  const keep = (to: T) => {
    store.set(to)
    try {
      localStorage.setItem(name, JSON.stringify(to))
    } catch {
      /* it holds until the page closes */
    }
  }
  return {
    now: store.now,
    first: store.first,
    hear: store.hear,
    /** All of it, instead of what was there. */ set: keep,
    change: (parts: Partial<T>) => keep({ ...store.now(), ...parts }),
    forget() {
      store.set(usual)
      try {
        localStorage.removeItem(name)
      } catch {
        /* nothing was kept */
      }
    },
  }
}
