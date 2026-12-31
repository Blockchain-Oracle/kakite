import { useSyncExternalStore } from 'react'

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
