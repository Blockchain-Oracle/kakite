import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import type { Cutout } from '@app/ui/signed/cutout'
import { type FilmName, filmOf, secondsOf } from './films'

/** Where one example has got to: asked, being signed, turning into words, done. "still" is the finished picture before anything has moved. */
export type Beat = 'still' | 'said' | 'signing' | 'checking' | 'writing' | 'written'

/** Resolves after a while, or never once the show has been stopped. */
export const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done) => {
    const timer = setTimeout(done, ms)
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  })

/** Runs a scene from its start whenever it becomes active or its key changes, and drops it when it isn't. */
export function useShow(active: boolean, key: string, run: (signal: AbortSignal, key: string) => Promise<void>, stopped: () => void) {
  const begin = useEffectEvent(run)
  const end = useEffectEvent(stopped)
  useEffect(() => {
    if (!active) return
    const stop = new AbortController()
    void begin(stop.signal, key)
    return () => {
      stop.abort()
      end()
    }
  }, [active, key])
}

export function useMedia(query: string) {
  return useSyncExternalStore(
    (changed) => {
      const media = matchMedia(query)
      media.addEventListener('change', changed)
      return () => media.removeEventListener('change', changed)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}

const covers = new EventTarget()
let isCovered = false
/** The open menu asks the page behind it to hold still, so only one person moves at a time. */
export function coverPage(covered: boolean) {
  isCovered = covered
  covers.dispatchEvent(new Event('change'))
}

/** True while someone could be looking at the page: its tab is in front and no menu covers it. */
export function useWatching() {
  return useSyncExternalStore(
    (changed) => {
      document.addEventListener('visibilitychange', changed)
      covers.addEventListener('change', changed)
      return () => {
        document.removeEventListener('visibilitychange', changed)
        covers.removeEventListener('change', changed)
      }
    },
    () => document.visibilityState === 'visible' && !isCovered,
    () => false,
  )
}

export const LESS_MOVEMENT = '(prefers-reduced-motion: reduce)'
/** The same words as the "pinned" variant in the theme. */
export const PINNED = '(min-width: 62rem) and (min-height: 40rem) and (prefers-reduced-motion: no-preference)'

/** True while at least this share of the element is on the screen. */
export function useInView(share: number) {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [isInView, setIsInView] = useState(false)
  useEffect(() => {
    if (!element) return
    const seen = new IntersectionObserver(([entry]) => setIsInView(entry?.isIntersecting ?? false), { threshold: share })
    seen.observe(element)
    return () => seen.disconnect()
  }, [element, share])
  return [setElement, isInView] as const
}

/** She signs, and the lines follow her hands as she does. Where the film can't play, the lines still take her time. */
export async function signIt(signer: Cutout | null, film: FilmName, signal: AbortSignal, ...lines: (HTMLElement | null)[]) {
  const onProgress = (part: number) => {
    for (const line of lines) line?.style.setProperty('--drawn', part.toFixed(3))
  }
  const answer = signer ? await signer.play(filmOf(film), { signal, onProgress }) : 'refused'
  if (answer === 'done') return
  const began = performance.now()
  for (let part = 0; part < 1 && !signal.aborted; part = Math.min(1, (performance.now() - began) / 1_000 / secondsOf(film))) {
    onProgress(part)
    await new Promise(requestAnimationFrame)
  }
}
