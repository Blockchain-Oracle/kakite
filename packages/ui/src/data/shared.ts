import { useSyncExternalStore } from 'react'

/** One value that several parts of the page look at. */
export function shared<T>(first: T) {
  let now = first
  const hearing = new Set<() => void>()
  const hear = (tell: () => void) => {
    hearing.add(tell)
    return () => {
      hearing.delete(tell)
    }
  }
  return {
    now: () => now,
    set(to: T) {
      now = to
      hearing.forEach((tell) => tell())
    },
    useNow: () =>
      useSyncExternalStore(
        hear,
        () => now,
        () => first,
      ),
  }
}

const never = () => () => {}
/** What this device can do is only known in its browser. The page that comes first is made on our server. */
export const useInBrowser = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  )

const hearFront = (tell: () => void) => {
  document.addEventListener('visibilitychange', tell)
  return () => document.removeEventListener('visibilitychange', tell)
}
/** This page is in front of you. In any other tab the camera is off. */
export const useInFront = () =>
  useSyncExternalStore(
    hearFront,
    () => !document.hidden,
    () => false,
  )
