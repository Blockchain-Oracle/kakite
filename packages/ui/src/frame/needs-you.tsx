// Something needs them, and they may be looking somewhere else: the edge of the page lights up, its name in the tab says how many wait, and a phone buzzes. Never a sound.
import { waitingForYou } from '@kakite/core/now/waiting'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useFilms } from '../use/films.ts'
import { useHeard } from '../use/home-sounds.ts'
import { useKnocks } from '../use/link.ts'
import { isDraft } from '../data/making.ts'
import { isKind } from '@kakite/core/kept/kept'
import { useEngine } from '../use/provider.tsx'
import { useThings } from '../use/things.ts'
import { useWishes } from '../use/wishes.ts'
import { buzz } from '../engine/buzz.ts'
import { maybe } from './hears.tsx'
import { useAudience } from '../look/audience.ts'

/** Whoever pressed or typed a moment ago is looking at it already. */
const LOOKS_FOR_MS = 5_000,
  /** Whoever signed something waits for what comes of it. */ WAITS_FOR_MS = 30_000
/** Twice, slowly. Three times in a second can make somebody ill. */
const LIT_MS = 3_200

let touchedAt = 0
if (typeof document !== 'undefined')
  for (const what of ['pointerdown', 'keydown'] as const)
    document.addEventListener(
      what,
      () => {
        touchedAt = Date.now()
      },
      { capture: true, passive: true },
    )

/** Everything that waits for them, the way Home counts it. Things of one job count as one. */
export function useWaits() {
  const data = useThings(),
    films = useFilms(),
    wishes = useWishes()
  return {
    data,
    loading: data.loading,
    ...waitingForYou(data.cards, data.jobs, data.things.filter(isKind('note')).filter(isDraft), films, wishes),
  }
}

export function NeedsYou({ title }: { title: string }) {
  const { asks, count: waits, loading, data } = useWaits(),
    knocks = useKnocks(),
    { first } = useEngine(),
    count = waits + knocks.length,
    known = useRef<string[]>(undefined),
    [isLit, setIsLit] = useState(false),
    ids = loading || !data.checked ? undefined : [...asks, ...knocks.map(({ id }) => id)].join()
  const come = (now: string[]) => {
    // What waited already when the page opened is on Home, and it's no news.
    const isNew = known.current !== undefined && now.some((id) => !known.current!.includes(id))
    known.current = now
    const { hands, lastUp = 0 } = first.facts.now(),
      isHere = hands !== 'away' || Date.now() - lastUp < WAITS_FOR_MS || Date.now() - touchedAt < LOOKS_FOR_MS
    if (!isNew || (!document.hidden && isHere)) return
    buzz()
    setIsLit(true)
  }
  const comes = useEffectEvent(come)
  useEffect(() => {
    if (ids === undefined) return
    const soon = setTimeout(() => comes(ids ? ids.split(',') : []), 0)
    return () => clearTimeout(soon)
  }, [ids])
  const { quiet } = useAudience()
  const [sound] = useHeard(),
    says = quiet ? 'Kakite' : sound ? maybe(sound) : `${count ? `(${count}) ` : ''}${title}`
  useEffect(() => {
    document.title = quiet ? 'Kakite' : `${says} · Kakite`
  }, [says, quiet])
  // Nobody saw it on a page that was behind another one. So it's lit when they come back.
  useEffect(() => {
    if (!isLit) return
    let over: ReturnType<typeof setTimeout> | undefined
    const seen = () => {
      clearTimeout(over)
      if (!document.hidden) over = setTimeout(() => setIsLit(false), LIT_MS)
    }
    seen()
    document.addEventListener('visibilitychange', seen)
    return () => {
      clearTimeout(over)
      document.removeEventListener('visibilitychange', seen)
    }
  }, [isLit])
  return isLit ? <div className="edge" aria-hidden /> : null
}
