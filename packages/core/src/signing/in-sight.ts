// Can anybody see our page? In front of another tab there can be a small window of it, and as long as that's open the browser goes on drawing: tried on 30 December 2026, 60 pictures a second instead of none.
type Small = EventTarget & { window: Window | null }
const small = () => (globalThis as { documentPictureInPicture?: Small }).documentPictureInPicture

export const isInSight = () => !document.hidden || Boolean(small()?.window)

/** Whenever that may have changed. What comes back stops it. */
export function whenSightChanges(then: () => void) {
  const its = small(),
    closes = () => {
      setTimeout(then)
    },
    watches = () => its?.window?.addEventListener('pagehide', closes, { once: true }),
    opens = () => {
      watches()
      then()
    }
  document.addEventListener('visibilitychange', then)
  its?.addEventListener('enter', opens)
  watches()
  return () => {
    document.removeEventListener('visibilitychange', then)
    its?.removeEventListener('enter', opens)
    its?.window?.removeEventListener('pagehide', closes)
  }
}
