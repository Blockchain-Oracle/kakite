// One value, and whoever wants to know when it's another one. Everything in Kakite that goes on while you look at something else stands in one of these.

export type Store<T> = {
  now: () => T
  /** How it was in the beginning. */ first: () => T
  set: (to: T) => void
  /** Called after every change, until what comes back is called. */
  hear: (tell: () => void) => () => void
}
export function newStore<T>(first: T) {
  let now = first
  const hearing = new Set<() => void>()
  return {
    now: () => now,
    first: () => first,
    set(to: T) {
      if (Object.is(to, now)) return
      now = to
      for (const tell of hearing) tell()
    },
    hear(tell: () => void) {
      hearing.add(tell)
      return () => {
        hearing.delete(tell)
      }
    },
    /** It's over, and nobody hears of it any more. */
    end: () => hearing.clear(),
  }
}

/** The same for something with parts. Only what's really different is a change. */
export function newState<T extends object>(first: T) {
  const store = newStore(first)
  return {
    ...store,
    change(parts: Partial<T>) {
      const was = store.now()
      if ((Object.keys(parts) as (keyof T)[]).some((its) => !Object.is(parts[its], was[its])))
        store.set({ ...was, ...parts })
    },
  }
}
