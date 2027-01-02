// Everything the Mac knows that decides who goes first. It's told once when it changes, and asked for by a page that has just begun.
import type { Facts } from '@kakite/core/now/now'
import { powerMonitor } from 'electron'
import { its, locked } from './now.ts'
import { tellOver } from './over.ts'
import { soundsNow } from './signals/sounds.ts'

/** A key or the mouse, in the last minute. */
const THERE_S = 60,
  LOOKS_EVERY_MS = 10_000
type Mac = Pick<Facts, 'awake' | 'locked' | 'shared' | 'sounds' | 'there'>

export const factsNow = (): Mac => ({
  awake: !locked(),
  locked: its.screenLocked,
  shared: its.sharingChosen || (its.mirrored ?? 'unknown'),
  sounds: soundsNow(),
  there: powerMonitor.getSystemIdleTime() < THERE_S,
})
let told: Partial<Record<keyof Mac, string>> = {}
/** Only what's new. */
export function tellFacts() {
  const now = factsNow(),
    news = Object.entries(now).filter(([name, is]) => told[name as keyof Mac] !== JSON.stringify(is))
  if (!news.length) return
  told = Object.fromEntries(Object.entries(now).map(([name, is]) => [name, JSON.stringify(is)]))
  tellOver('facts', Object.fromEntries(news))
}
export const watchFacts = () => void setInterval(tellFacts, LOOKS_EVERY_MS)
