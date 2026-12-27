import { useEffect, useState } from 'react'

type PictureInPicture = { requestWindow: (options: { width: number; height: number; preferInitialWindowPlacement?: boolean }) => Promise<Window> }
const api = () => (globalThis as { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture
const SIZE = { width: 440, height: 380 }
/** Words with no styles beat an empty window, but only after this. */
const DRESSED_WITHIN_MS = 1_500

export const canFloat = () => api() !== undefined

/** The new window starts out bare. It gets this page's own styles, fonts and language, and shows nothing until they're there. */
async function dress(small: Window) {
  small.document.documentElement.lang = document.documentElement.lang
  small.document.documentElement.className = document.documentElement.className
  small.document.title = document.title
  const sheets = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((sheet) => small.document.importNode(sheet, true))
  const loaded = sheets
    .filter((sheet) => sheet.localName === 'link')
    .map(
      (sheet) =>
        new Promise<void>((resolve) => {
          sheet.addEventListener('load', () => resolve(), { once: true })
          sheet.addEventListener('error', () => resolve(), { once: true })
        }),
    )
  small.document.head.append(...sheets)
  await Promise.race([Promise.all(loaded), new Promise((resolve) => setTimeout(resolve, DRESSED_WITHIN_MS))])
}

/** A small window of ours that stays above every other one. Has to be opened by a press. */
export function useFloating() {
  const [small, setSmall] = useState<Window>()

  useEffect(() => {
    if (!small) return
    const gone = () => setSmall(undefined)
    small.addEventListener('pagehide', gone, { once: true })
    return () => {
      small.removeEventListener('pagehide', gone)
      small.close()
    }
  }, [small])

  return {
    small,
    open: async () => {
      const opened = await api()?.requestWindow(SIZE).catch(() => undefined)
      if (!opened) return
      await dress(opened)
      // Closed again before it was ready.
      if (!opened.closed) setSmall(opened)
    },
    close: () => setSmall(undefined),
  }
}
