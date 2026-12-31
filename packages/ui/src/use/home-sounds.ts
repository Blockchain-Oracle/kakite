// What Kakite hears at home, for whoever shows it.
import { useEffect } from 'react'
import { heard, kept, load, missed, nameless, now, USUAL, usualOne, windows, type News } from '../data/home-sounds.ts'
import { device } from '../engine/device.ts'
import { useStore } from './store.ts'

export const useHomeNow = () => useStore(now),
  useHeard = () => useStore(heard),
  useMissed = () => useStore(missed),
  /** Why it can't hear their name, though it hears everything else. */ useNameless = () => useStore(nameless)

/** What's on, and everything it learned. */
export function useHomeSounds() {
  const its = useStore(kept)
  useEffect(() => {
    if (!kept.now()) void load()
    windows?.postMessage({ asks: true } satisfies News)
  }, [])
  const sounds = its?.sounds ?? [],
    usual = USUAL.map((one) => sounds.find(({ id }) => id === one) ?? usualOne(one)),
    own = sounds.filter((one) => !one.usual)
  return {
    isLoading: !its,
    usual,
    own,
    called: its?.called ?? '',
    isCalled: Boolean(its?.isCalled && device().home?.name),
    isTalk: Boolean(its?.isTalk),
    isAny: Boolean(
      its &&
      (its.isTalk || sounds.some(({ isOn }) => isOn) || (its.isCalled && its.called.trim() && device().home?.name)),
    ),
  }
}
