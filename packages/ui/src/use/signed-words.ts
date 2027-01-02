// The words that are being signed to you, where they stand on a page of ours: pale while you wait, and the sentence they're at in the marker.
import type { Box } from '@kakite/core/asking/seeing'
import { newStore } from '@kakite/core/store'
import { useEffect, useRef, useState } from 'react'
import { useStore } from './store.ts'
import { bringIntoSight, boxOf, findWords, markWords, unmarkWords } from './words-on-page.ts'

/** The marker runs over all of it in about the time it takes until somebody comes. */
const RUNS_MS = 1_400
export type WordsHere = { /** Every sentence of it. */ isAll: boolean; box?: Box | undefined }
const NOWHERE: WordsHere = { isAll: false }

export function useSignedWords(
  sentences: readonly string[] | undefined,
  /** The one they're at. */ at: number | undefined,
  isMarked: boolean,
) {
  const [here] = useState(() => newStore(NOWHERE)),
    /** The same words are the same text, whoever made the list. */ key = sentences?.join('\n'),
    /** The marker runs over them once. */ ranRef = useRef<string>(undefined)
  useEffect(() => {
    if (!key) return
    const look = () => {
      const spots = findWords(key.split('\n'))
      here.set({ isAll: spots.every(Boolean), box: boxOf(spots.flatMap((spot) => spot ?? [])) })
    }
    look()
    addEventListener('resize', look)
    return () => {
      removeEventListener('resize', look)
      here.set(NOWHERE)
    }
  }, [here, key])
  useEffect(() => {
    if (!key || !isMarked) return
    // Looked for anew at every sentence: the page may have drawn itself again meanwhile.
    const spots = findWords(key.split('\n')),
      all = spots.flatMap((spot) => spot ?? []),
      now = at === undefined ? undefined : spots[at]
    if (now) bringIntoSight(now)
    let frame = 0
    const began = performance.now(),
      runs = ranRef.current !== key && at === undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches,
      run = () => {
        const share = !runs ? 1 : Math.min(1, (performance.now() - began) / RUNS_MS)
        markWords(all, now, share)
        if (share < 1) frame = requestAnimationFrame(run)
      }
    ranRef.current = key
    run()
    return () => {
      cancelAnimationFrame(frame)
      unmarkWords()
    }
  }, [key, at, isMarked])
  return useStore(here)
}
